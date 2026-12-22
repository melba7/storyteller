import Foundation

// The links in an episode's notes. The notes are kept as plain text, and a link written as words
// ("read the story") says nothing about where it leads, so it is kept as
// `[read the story](https://address)`. The app's pages draw that as a link (notesLinks.ts); every
// other reader of the notes takes the words alone.

extension FeedParser {
  nonisolated(unsafe) private static let anchorTag = try! NSRegularExpression(
    pattern: "<(/?)a(?=[\\s>/])([^>]*)>", options: [.caseInsensitive])
  nonisolated(unsafe) private static let addressOf = try! NSRegularExpression(
    pattern: "(?:^|\\s)href\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"']+))",
    options: [.caseInsensitive])

  /// Two characters of Unicode's private area stand where a link starts and ends while the tags
  /// around it are taken out.
  private static let linkStart: Unicode.Scalar = "\u{E000}"
  private static let linkEnd: Unicode.Scalar = "\u{E001}"

  /// An episode's notes: `plainText`, with each link to a web page kept beside its words.
  static func notesText(_ html: String) -> String {
    let (marked, addresses) = markLinks(html)
    guard !addresses.isEmpty else { return plainText(html) }
    let pieces = withoutTags(marked).unicodeScalars.split(
      separator: linkStart, omittingEmptySubsequences: false)
    var text = String(pieces[0])
    for (piece, address) in zip(pieces.dropFirst(), addresses) {
      guard let end = piece.firstIndex(of: linkEnd) else {
        text += String(piece)
        continue
      }
      text += link(String(piece[..<end]), to: address)
      text += String(piece[piece.index(after: end)...])
    }
    return tidyLines(text)
  }

  /// The notes with each web link's tags changed for the two marks, and the links' addresses in
  /// order. A line break inside a link's words is only white space, as it is on a web page.
  private static func markLinks(_ html: String) -> (String, [String]) {
    // A quick look first, byte by byte: a feed can have thousands of texts without a link.
    guard zip(html.utf8, html.utf8.dropFirst()).contains(where: { $0 == 0x3C && $1 | 0x20 == 0x61 })
    else { return (html, []) }
    var source = html
    if source.unicodeScalars.contains(where: { $0 == linkStart || $0 == linkEnd }) {
      source.unicodeScalars.removeAll { $0 == linkStart || $0 == linkEnd }
    }

    var marked = ""
    var addresses: [String] = []
    var last = source.startIndex
    var open = false
    func copy(to end: String.Index) {
      let text = source[last..<end]
      marked += open ? String(text.map { $0.isNewline ? " " : $0 }) : String(text)
    }
    let whole = NSRange(source.startIndex..., in: source)
    for match in anchorTag.matches(in: source, options: [], range: whole) {
      guard let tag = Range(match.range, in: source),
        let slash = Range(match.range(at: 1), in: source),
        let attributes = Range(match.range(at: 2), in: source)
      else { continue }
      copy(to: tag.lowerBound)
      last = tag.upperBound
      // A link that starts inside another ends it, as it does on a web page.
      if open { marked.unicodeScalars.append(linkEnd) }
      open = false
      if slash.isEmpty, let address = webAddress(in: String(source[attributes])) {
        marked.unicodeScalars.append(linkStart)
        addresses.append(address)
        open = true
      }
    }
    // What follows a link that never ends keeps its line breaks.
    open = false
    copy(to: source.endIndex)
    return (marked, addresses)
  }

  /// The http(s) address in an `<a>` tag's attributes, written so that it can stand between round
  /// brackets. Nil for anything else (`mailto:`, a place on the page) and for an endless one.
  private static func webAddress(in attributes: String) -> String? {
    let whole = NSRange(attributes.startIndex..., in: attributes)
    guard let match = addressOf.firstMatch(in: attributes, options: [], range: whole) else {
      return nil
    }
    let raw = (1...3).lazy.compactMap { Range(match.range(at: $0), in: attributes) }
      .first.map { String(attributes[$0]) } ?? ""
    let address = decodeEntities(raw).filter { !$0.isNewline }
      .trimmingCharacters(in: .whitespaces)
    guard let scheme = ["https://", "http://"].first(where: address.lowercased().hasPrefix),
      address.count > scheme.count, address.count <= 2000
    else { return nil }
    return [("(", "%28"), (")", "%29"), ("<", "%3C"), (">", "%3E"), (" ", "%20"), ("\t", "")]
      .reduce(scheme + address.dropFirst(scheme.count)) { text, change in
        text.replacingOccurrences(of: change.0, with: change.1)
      }
  }

  /// The words of a link with their address. White space around the words stays outside, and each
  /// line of a link over several lines is a link of its own.
  private static func link(_ words: String, to address: String) -> String {
    words.split(separator: "\n", omittingEmptySubsequences: false).map { line in
      let text = line.split(whereSeparator: \.isWhitespace).joined(separator: " ")
      // A picture has no words, an address says itself where it leads, and words whose own
      // brackets don't pair up could not be told from the link's.
      if text.isEmpty || text == address || !bracketsPair(text) { return String(line) }
      let before = line.first?.isWhitespace == true ? " " : ""
      let after = line.last?.isWhitespace == true ? " " : ""
      return "\(before)[\(text)](\(address))\(after)"
    }.joined(separator: "\n")
  }

  /// Whether every square bracket has its partner, with no pair inside another.
  private static func bracketsPair(_ text: String) -> Bool {
    var open = false
    for sign in text where sign == "[" || sign == "]" {
      if (sign == "[") == open { return false }
      open.toggle()
    }
    return !open
  }
}
