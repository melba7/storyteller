// LOFI-FORK: the wording of the lock screen's second line (see FORK.md). Plain values only.
import Foundation

public enum LockScreenLine {
  /// The most characters of a chapter's title on the line, the "…" included.
  public static let maxChapterLength = 60

  /// The line under the episode's title: "Chapter · Show" while a chapter with a title plays, the
  /// show alone with no chapter, and the chapter alone when the show has no name. Both are
  /// trimmed, line breaks become spaces, and a long chapter title ends in "…".
  public static func artist(chapter: String?, show: String) -> String {
    let show = tidy(show)
    var chapter = tidy(chapter ?? "")
    if chapter.isEmpty { return show }
    if chapter.count > maxChapterLength {
      chapter = ChapterTitle.cut(chapter, to: maxChapterLength)
    }
    return show.isEmpty ? chapter : "\(chapter) · \(show)"
  }

  /// Runs of spaces and line breaks become one space; the ends are trimmed.
  private static func tidy(_ text: String) -> String {
    text.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
  }
}
