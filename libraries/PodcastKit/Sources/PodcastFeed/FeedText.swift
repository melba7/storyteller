import Foundation

// The small readers behind FeedParser: show notes as plain text, durations and dates.

extension FeedParser {
  // MARK: Notes

  nonisolated(unsafe) private static let breakingTags = try! NSRegularExpression(
    pattern: "<br\\s*/?>|</(?:p|li|div|h[1-6]|tr|blockquote)\\s*>", options: [.caseInsensitive])
  nonisolated(unsafe) private static let anyTag = try! NSRegularExpression(
    pattern: "<!--.*?-->|</?[A-Za-z][^>]*>", options: [.dotMatchesLineSeparators])
  nonisolated(unsafe) private static let entity = try! NSRegularExpression(
    pattern: "&(#[xX][0-9A-Fa-f]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);")

  private static let namedEntities: [String: String] = {
    var names = [
      "amp": "&", "lt": "<", "gt": ">", "quot": "\"", "apos": "'",
      "ndash": "–", "mdash": "—", "hellip": "…", "lsquo": "‘", "rsquo": "’", "sbquo": "‚",
      "ldquo": "“", "rdquo": "”", "bdquo": "„", "lsaquo": "‹", "rsaquo": "›",
      "trade": "™", "bull": "•", "euro": "€", "minus": "−", "larr": "←", "rarr": "→",
      "ensp": " ", "emsp": " ", "thinsp": " ", "zwj": "\u{200D}", "zwnj": "\u{200C}",
      "OElig": "Œ", "oelig": "œ", "Scaron": "Š", "scaron": "š", "Yuml": "Ÿ",
    ]
    for (offset, name) in latinNames.split(separator: " ").enumerated() {
      names[String(name)] = Unicode.Scalar(0xA0 + offset).map { String(Character($0)) }
    }
    names["nbsp"] = " "
    return names
  }()

  /// HTML's names for the characters 160 to 255, in their order.
  private static let latinNames = """
    nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr \
    deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest \
    Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc \
    Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute \
    THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave \
    iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc \
    uuml yacute thorn yuml
    """

  /// Show notes as plain text: tags removed, entities decoded, `<br>`, `</p>` and `</li>` turned
  /// into line breaks and runs of blank lines collapsed to one.
  static func plainText(_ html: String) -> String {
    tidyLines(withoutTags(html))
  }

  static func withoutTags(_ html: String) -> String {
    var text = replace(breakingTags, in: html, with: "\n")
    text = replace(anyTag, in: text, with: "")
    text = decodeEntities(text)
    return text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(
      of: "\r", with: "\n")
  }

  /// Runs of white space as one space, none at a line's ends, and never two empty lines.
  static func tidyLines(_ text: String) -> String {
    var lines: [String] = []
    for raw in text.components(separatedBy: "\n") {
      let line = raw.split(whereSeparator: { $0 == " " || $0 == "\t" || $0 == "\u{A0}" })
        .joined(separator: " ")
      if line.isEmpty && (lines.last?.isEmpty ?? true) { continue }
      lines.append(line)
    }
    while lines.last?.isEmpty == true { lines.removeLast() }
    return lines.joined(separator: "\n")
  }

  /// A title or a name as one line of plain text.
  static func plainLine(_ html: String) -> String {
    plainText(html).split(whereSeparator: \.isWhitespace).joined(separator: " ")
  }

  private static func replace(_ regex: NSRegularExpression, in text: String, with template: String)
    -> String
  {
    let range = NSRange(text.startIndex..., in: text)
    return regex.stringByReplacingMatches(
      in: text, options: [], range: range,
      withTemplate: NSRegularExpression.escapedTemplate(for: template))
  }

  /// Decodes common named entities and numeric ones in one pass. Anything it does not know stays as written.
  static func decodeEntities(_ text: String) -> String {
    let whole = NSRange(text.startIndex..., in: text)
    var result = ""
    var last = text.startIndex
    for match in entity.matches(in: text, options: [], range: whole) {
      guard let all = Range(match.range, in: text), let body = Range(match.range(at: 1), in: text)
      else { continue }
      let name = String(text[body])
      guard let decoded = decode(entity: name) else { continue }
      result += text[last..<all.lowerBound]
      result += decoded
      last = all.upperBound
    }
    result += text[last...]
    return result
  }

  private static func decode(entity name: String) -> String? {
    if name.hasPrefix("#") {
      let digits = name.dropFirst()
      let value: UInt32?
      if digits.first == "x" || digits.first == "X" {
        value = UInt32(digits.dropFirst(), radix: 16)
      } else {
        value = UInt32(digits)
      }
      guard let value, let scalar = Unicode.Scalar(value) else { return nil }
      return value == 0xA0 ? " " : String(Character(scalar))
    }
    return namedEntities[name]
  }

  // MARK: Audio

  private static let audioExtensions: [String: String] = [
    "mp3": "audio/mpeg", "m4a": "audio/x-m4a", "aac": "audio/aac", "mp4": "audio/mp4",
    "ogg": "audio/ogg", "oga": "audio/ogg", "opus": "audio/ogg", "wav": "audio/wav",
    "flac": "audio/flac",
  ]

  /// An enclosure is audio when its type says so. Otherwise the address decides: a known audio
  /// extension is trusted whatever the type says ("mp3", "application/x-mp3", a .m4a labelled
  /// video), except .mp4, which is trusted only with a missing or generic type (it is often video).
  static func looksLikeAudio(type: String, url: URL) -> Bool {
    if type.hasPrefix("audio/") { return true }
    let ext = url.pathExtension.lowercased()
    guard audioExtensions[ext] != nil else { return false }
    if ext != "mp4" { return true }
    return type.isEmpty || type == "application/octet-stream" || type == "binary/octet-stream"
  }

  /// The type to keep for an enclosure taken as audio: its own when it says audio, else the
  /// one its extension names.
  static func audioType(_ type: String, url: URL) -> String {
    type.hasPrefix("audio/") ? type : guessedType(url)
  }

  /// The type to store when the feed gave none.
  static func guessedType(_ url: URL) -> String {
    audioExtensions[url.pathExtension.lowercased()] ?? "audio/mpeg"
  }

  // MARK: Durations

  /// `HH:MM:SS`, `MM:SS` or plain seconds (decimals allowed). Anything else is nil, and so is a
  /// length of 0: some hosts write that when they did not measure the file, and it is no length.
  static func parseDuration(_ text: String) -> Double? {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    let parts = trimmed.components(separatedBy: ":")
    guard (1...3).contains(parts.count) else { return nil }
    var total = 0.0
    for (index, part) in parts.enumerated() {
      let isLast = index == parts.count - 1
      let pattern = isLast ? "^[0-9]+(\\.[0-9]+)?$" : "^[0-9]+$"
      guard part.range(of: pattern, options: .regularExpression) != nil, let value = Double(part)
      else { return nil }
      total = total * 60 + value
    }
    return total > 0 ? total : nil
  }

  // MARK: Dates

  /// Reads RFC 822 dates and their usual variants, and ISO 8601 as a last try.
  /// Make one per feed: a date formatter is slow to create.
  final class DateParser {
    private let formats: [(twoDigitYear: Bool, formatter: DateFormatter)]
    private let iso = ISO8601DateFormatter()

    private static let zones: [String: String] = [
      "GMT": "+0000", "UT": "+0000", "UTC": "+0000", "Z": "+0000",
      "EST": "-0500", "EDT": "-0400", "CST": "-0600", "CDT": "-0500",
      "MST": "-0700", "MDT": "-0600", "PST": "-0800", "PDT": "-0700",
    ]

    init() {
      var formats: [(Bool, DateFormatter)] = []
      for twoDigitYear in [false, true] {
        for month in ["MMM", "MMMM"] {
          for seconds in [":ss", ""] {
            let formatter = DateFormatter()
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.timeZone = TimeZone(secondsFromGMT: 0)
            formatter.calendar = Calendar(identifier: .gregorian)
            formatter.dateFormat = "d \(month) \(twoDigitYear ? "yy" : "yyyy") HH:mm\(seconds) Z"
            formats.append((twoDigitYear, formatter))
          }
        }
      }
      self.formats = formats
    }

    func parse(_ text: String) -> Date? {
      var words = text.split(whereSeparator: { $0.isWhitespace }).map(String.init)
      guard !words.isEmpty else { return nil }
      if let first = words.first, first.hasSuffix(",") { words.removeFirst() }  // "Mon,"
      if let date = iso.date(from: words.joined(separator: " ")) { return date }

      // Put the zone in the form `+hhmm`; no zone means UTC.
      if let zone = words.last {
        if zone.range(of: "^[+-][0-9]{2}:?[0-9]{2}$", options: .regularExpression) != nil {
          words[words.count - 1] = zone.replacingOccurrences(of: ":", with: "")
        } else if let offset = Self.zones[zone.uppercased()] {
          words[words.count - 1] = offset
        } else {
          words.append("+0000")
        }
      }
      let normalised = words.joined(separator: " ")
      let twoDigitYear =
        normalised.range(
          of: "^[0-9]{1,2} [A-Za-z]+ [0-9]{2} [0-9]", options: .regularExpression) != nil
      for (isTwoDigit, formatter) in formats where isTwoDigit == twoDigitYear {
        if let date = formatter.date(from: normalised) { return date }
      }
      return nil
    }
  }

  static func parseDate(_ text: String) -> Date? {
    DateParser().parse(text)
  }
}
