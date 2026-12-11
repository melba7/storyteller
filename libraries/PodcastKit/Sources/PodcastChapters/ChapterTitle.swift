// LOFI-FORK: titles for the chapters the phone makes (see FORK.md). Plain values only.
import Foundation

/// Something that can name a chapter from its first words, such as Apple's on-device model.
/// Nil means "no answer": the caller uses `ChapterTitle.fallback`.
public protocol ChapterTitling: Sendable {
  func title(for text: String) async -> String?
}

public enum ChapterTitle {
  /// The most characters of a title, the "…" included.
  public static let maxLength = 50
  /// The most words the first sentence is cut to.
  public static let maxWords = 8
  /// Said at the start of a stretch of talk, never part of a good title.
  static let filler: Set<String> = ["so", "and", "okay", "well", "um"]

  /// A title from the chapter's own first words: its first sentence (at most 8 words) without the
  /// filler at the start, capitalised and at most 50 characters. Empty when nothing is left.
  public static func fallback(from text: String) -> String {
    var words = text.split(whereSeparator: { $0.isWhitespace }).map(String.init)
    while let first = words.first, filler.contains(bare(first)) { words.removeFirst() }
    guard !words.isEmpty else { return "" }
    var sentence = words.joined(separator: " ")
    if let end = sentenceEnd(in: sentence) { sentence = String(sentence[..<end]) }
    let short = sentence.split(separator: " ").prefix(maxWords).joined(separator: " ")
    return finish(short)
  }

  /// The most words of a model's answer that can be a title. A longer answer is an explanation.
  static let maxAnswerWords = 10
  /// How a refusal or an apology starts, lower case, with straight apostrophes.
  static let refusals = ["sorry", "i'm sorry", "i can't", "i cannot", "as an ai", "i am unable"]

  /// What a model answered, as a title: its first line without markdown marks (`*`, `#`,
  /// backticks), quotes, a "Title:" lead or a full stop at the end, at most 50 characters. Nil
  /// when nothing is left, when it is a refusal or an apology, or when it runs over 10 words (the
  /// caller then uses the chapter's first words).
  public static func clean(_ answer: String) -> String? {
    guard
      let line = answer.split(whereSeparator: { $0.isNewline }).map({ $0.trimmingCharacters(in: .whitespaces) })
        .first(where: { !$0.isEmpty })
    else { return nil }
    let marks = CharacterSet(charactersIn: "*#`")
    var text = unquoted(String(line.unicodeScalars.filter { !marks.contains($0) }.map(Character.init)))
    if text.lowercased().hasPrefix("title:") { text = unquoted(String(text.dropFirst(6))) }
    let lower = text.lowercased().replacingOccurrences(of: "\u{2019}", with: "'")
    if refusals.contains(where: { lower.hasPrefix($0) }) { return nil }
    if text.split(whereSeparator: { $0.isWhitespace }).count > maxAnswerWords { return nil }
    let title = finish(text)
    return title.isEmpty ? nil : title
  }

  /// `text` cut to `limit` characters, ending in "…" (the cut never leaves a space or a comma
  /// before it). Text that fits is returned as it is.
  static func cut(_ text: String, to limit: Int) -> String {
    guard text.count > limit else { return text }
    let head = String(text.prefix(limit - 1)).trimmingCharacters(in: trailing)
    return head + "…"
  }

  // MARK: Pieces

  private static let trailing = CharacterSet.whitespaces.union(CharacterSet(charactersIn: ",;:-–—"))
  private static let quotes = CharacterSet(charactersIn: "\"'“”‘’`«»")

  /// The word as it is compared with the filler list: no punctuation around it, lower case.
  private static func bare(_ word: String) -> String {
    word.trimmingCharacters(in: .punctuationCharacters).lowercased()
  }

  /// Where the first sentence ends: a full stop, question mark or exclamation mark that is
  /// followed by a space or the end (so "3.5" is not an end).
  private static func sentenceEnd(in text: String) -> String.Index? {
    var index = text.startIndex
    while index < text.endIndex {
      if ".?!".contains(text[index]) {
        let next = text.index(after: index)
        if next == text.endIndex || text[next] == " " { return index }
      }
      index = text.index(after: index)
    }
    return nil
  }

  private static func unquoted(_ text: String) -> String {
    text.trimmingCharacters(in: .whitespaces).trimmingCharacters(in: quotes)
      .trimmingCharacters(in: .whitespaces)
  }

  /// The ends cleaned, the first letter capitalised, and the length capped.
  private static func finish(_ text: String) -> String {
    var title = text.trimmingCharacters(in: trailing.union(CharacterSet(charactersIn: ".!?")))
    title = title.trimmingCharacters(in: quotes).trimmingCharacters(in: trailing)
    guard let first = title.first else { return "" }
    title = first.uppercased() + String(title.dropFirst())
    return cut(title, to: maxLength)
  }
}
