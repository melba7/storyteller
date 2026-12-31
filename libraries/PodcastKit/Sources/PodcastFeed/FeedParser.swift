import Foundation

#if canImport(FoundationXML)
  import FoundationXML  // On Linux, XMLParser lives here.
#endif

/// Reads a podcast RSS 2.0 feed, with the iTunes tags and `content:encoded`.
public enum FeedParser {
  public static func parse(_ data: Data) throws -> PodcastFeed {
    let reader = FeedReader()
    if reader.reads(data) { return reader.feed() }
    // Another kind of page has nothing to mend.
    if !reader.sawAnotherPage, let mended = mended(data) {
      let again = FeedReader()
      if again.reads(mended) { return again.feed() }
    }
    throw FeedError.notAFeed
  }
}

/// The XML delegate. It remembers the path of open elements, so each piece of text is
/// filed by where it sits ("rss/channel/item/title"). Element names are read as written
/// (with their prefix, like "itunes:author"), because feeds use the usual prefixes.
private final class FeedReader: NSObject, XMLParserDelegate {
  private struct Item {
    var guid = "", title = "", pubDate = "", duration = "", season = "", number = ""
    var description = "", summary = "", content = "", image = ""
    var audio: (url: URL, type: String, bytes: Int64?)?
    var transcripts: [FeedTranscript] = []
    var chaptersURL: URL?
    var people: [FeedPerson] = []
  }

  private var path: [String] = []
  private var text = ""
  private var item: Item?
  private let dates = FeedParser.DateParser()
  private var episodes: [FeedEpisode] = []

  private var sawChannel = false
  /// The page is no RSS at all: an HTML page, an Atom feed or something else.
  private(set) var sawAnotherPage = false
  private var title = "", author = "", showDescription = "", summary = "", subtitle = ""
  private var newFeedAddress = ""
  private var link = "", language = "", itunesImage = "", plainImage = ""
  private var topCategories: [String] = [], subCategories: [String] = []
  private var currentTop = ""
  private var people: [FeedPerson] = []
  private var funding: [FeedFunding] = []
  private var personAttributes: [String: String] = [:]
  private var fundingURL: URL?

  /// Reads the whole feed. False when it is not one, or not XML to the end.
  func reads(_ data: Data) -> Bool {
    let parser = XMLParser(data: data)
    parser.delegate = self
    return parser.parse() && parser.parserError == nil && sawChannel
  }

  func feed() -> PodcastFeed {
    PodcastFeed(
      title: title.isEmpty ? "Untitled podcast" : title,
      author: author.isEmpty ? nil : author,
      description: FeedParser.plainText([showDescription, summary, subtitle].first { !$0.isEmpty } ?? ""),
      imageURL: URL(string: itunesImage.isEmpty ? plainImage : itunesImage),
      link: URL(string: link),
      language: language.isEmpty ? nil : language,
      categories: topCategories + subCategories,
      people: people, funding: funding,
      episodes: episodes,
      newFeedURL: URL(string: newFeedAddress).flatMap(webAddress))
  }

  func parser(
    _ parser: XMLParser, didStartElement elementName: String, namespaceURI: String?,
    qualifiedName qName: String?, attributes: [String: String]
  ) {
    let name = elementName.lowercased()
    if path.isEmpty && name != "rss" {
      sawAnotherPage = true
      parser.abortParsing()
      return
    }
    path.append(name)
    text = ""
    switch path.joined(separator: "/") {
    case "rss/channel":
      sawChannel = true
    case "rss/channel/item":
      item = Item()
    case "rss/channel/itunes:image":
      if itunesImage.isEmpty { itunesImage = clean(attributes["href"] ?? "") }
    case "rss/channel/itunes:category":
      currentTop = clean(attributes["text"] ?? "")
      if !currentTop.isEmpty && !topCategories.contains(currentTop) { topCategories.append(currentTop) }
    case "rss/channel/itunes:category/itunes:category":
      let sub = clean(attributes["text"] ?? "")
      let name = "\(currentTop) › \(sub)"
      if !currentTop.isEmpty && !sub.isEmpty && !subCategories.contains(name) {
        subCategories.append(name)
      }
    case "rss/channel/item/itunes:image":
      item?.image = clean(attributes["href"] ?? "")
    case "rss/channel/item/enclosure":
      readEnclosure(attributes)
    case "rss/channel/item/podcast:transcript":
      readTranscript(attributes)
    case "rss/channel/item/podcast:chapters":
      readChapters(attributes)
    case "rss/channel/podcast:person", "rss/channel/item/podcast:person":
      personAttributes = attributes
    case "rss/channel/podcast:funding":
      fundingURL = URL(string: clean(attributes["url"] ?? "")).flatMap(webAddress)
    default:
      break
    }
  }

  func parser(_ parser: XMLParser, foundCharacters string: String) {
    text += string
  }

  func parser(_ parser: XMLParser, foundCDATA CDATABlock: Data) {
    text += String(decoding: CDATABlock, as: UTF8.self)
  }

  func parser(
    _ parser: XMLParser, didEndElement elementName: String, namespaceURI: String?,
    qualifiedName qName: String?
  ) {
    guard !path.isEmpty else { return }
    let value = clean(text)
    switch path.joined(separator: "/") {
    case "rss/channel/title": if title.isEmpty { title = FeedParser.plainLine(value) }
    case "rss/channel/link": if link.isEmpty { link = value }
    case "rss/channel/language": if language.isEmpty { language = value }
    case "rss/channel/description": if showDescription.isEmpty { showDescription = value }
    case "rss/channel/itunes:summary": if summary.isEmpty { summary = value }
    case "rss/channel/itunes:subtitle": if subtitle.isEmpty { subtitle = value }
    case "rss/channel/itunes:new-feed-url": if newFeedAddress.isEmpty { newFeedAddress = value }
    case "rss/channel/itunes:author": if author.isEmpty { author = FeedParser.plainLine(value) }
    case "rss/channel/image/url": if plainImage.isEmpty { plainImage = value }
    case "rss/channel/item/title": item?.title = value
    case "rss/channel/item/guid": item?.guid = value
    case "rss/channel/item/pubdate": item?.pubDate = value
    case "rss/channel/item/itunes:duration": item?.duration = value
    case "rss/channel/item/itunes:season": item?.season = value
    case "rss/channel/item/itunes:episode": item?.number = value
    case "rss/channel/item/description": item?.description = value
    case "rss/channel/item/itunes:summary": item?.summary = value
    case "rss/channel/item/content:encoded": item?.content = value
    case "rss/channel/podcast:person": addPerson(FeedParser.plainLine(value), to: &people)
    case "rss/channel/item/podcast:person":
      if item != nil { addPerson(FeedParser.plainLine(value), to: &item!.people) }
    case "rss/channel/podcast:funding":
      if let url = fundingURL, funding.count < FeedLimits.funding {
        funding.append(FeedFunding(url: url, label: FeedParser.plainLine(value)))
      }
      fundingURL = nil
    case "rss/channel/item": finishItem()
    default: break
    }
    path.removeLast()
    text = ""
  }

  private func clean(_ value: String) -> String {
    value.trimmingCharacters(in: .whitespacesAndNewlines)
  }

  /// Keeps the first enclosure that looks like audio.
  private func readEnclosure(_ attributes: [String: String]) {
    guard item?.audio == nil, let url = URL(string: clean(attributes["url"] ?? "")),
      url.scheme?.lowercased().hasPrefix("http") == true
    else { return }
    let type = clean(attributes["type"] ?? "").lowercased()
    guard FeedParser.looksLikeAudio(type: type, url: url) else { return }
    let bytes = Int64(clean(attributes["length"] ?? "")).flatMap { $0 > 0 ? $0 : nil }
    item?.audio = (url, FeedParser.audioType(type, url: url), bytes)
  }

  /// Keeps every transcript tag that has a web address.
  private func readTranscript(_ attributes: [String: String]) {
    guard let url = URL(string: clean(attributes["url"] ?? "")),
      url.scheme?.lowercased().hasPrefix("http") == true
    else { return }
    let language = clean(attributes["language"] ?? "")
    let rel = clean(attributes["rel"] ?? "")
    item?.transcripts.append(
      FeedTranscript(
        url: url, type: clean(attributes["type"] ?? "").lowercased(),
        language: language.isEmpty ? nil : language, rel: rel.isEmpty ? nil : rel))
  }

  /// Keeps the first chapters tag that has a web address and is a JSON file (or says no type).
  private func readChapters(_ attributes: [String: String]) {
    guard item?.chaptersURL == nil, let url = URL(string: clean(attributes["url"] ?? "")),
      url.scheme?.lowercased().hasPrefix("http") == true
    else { return }
    let type = clean(attributes["type"] ?? "").lowercased()
    guard type.isEmpty || type.contains("json") else { return }
    item?.chaptersURL = url
  }

  /// The address when it is http or https, otherwise nil.
  private func webAddress(_ url: URL) -> URL? {
    let scheme = url.scheme?.lowercased()
    return scheme == "http" || scheme == "https" ? url : nil
  }

  /// Adds the person whose tag just closed. A tag with no name is dropped, and so is any
  /// beyond the limit.
  private func addPerson(_ name: String, to list: inout [FeedPerson]) {
    let attributes = personAttributes
    personAttributes = [:]
    guard !name.isEmpty, list.count < FeedLimits.people else { return }
    let role = clean(attributes["role"] ?? "").lowercased()
    let group = clean(attributes["group"] ?? "").lowercased()
    list.append(
      FeedPerson(
        name: name, role: role.isEmpty ? "host" : role, group: group.isEmpty ? "cast" : group,
        imageURL: URL(string: clean(attributes["img"] ?? "")).flatMap(webAddress),
        link: URL(string: clean(attributes["href"] ?? "")).flatMap(webAddress)))
  }

  private func finishItem() {
    defer { item = nil }
    guard let item, let audio = item.audio else { return }
    // Lazy: most feeds fill all three with the same text, and only the first one is used.
    let notes = [item.content, item.description, item.summary].lazy
      .map(FeedParser.notesText).first { !$0.isEmpty } ?? ""
    let title = FeedParser.plainLine(item.title)
    episodes.append(
      FeedEpisode(
        guid: item.guid.isEmpty ? audio.url.absoluteString : item.guid,
        title: title.isEmpty ? "Untitled episode" : title,
        published: dates.parse(item.pubDate),
        durationSeconds: FeedParser.parseDuration(item.duration),
        notes: notes,
        audioURL: audio.url,
        audioType: audio.type,
        audioBytes: audio.bytes,
        imageURL: URL(string: item.image).flatMap { item.image.isEmpty ? nil : $0 },
        season: Int(item.season),
        number: Int(item.number),
        transcripts: item.transcripts, chaptersURL: item.chaptersURL, people: item.people))
  }
}
