// LOFI-FORK: the file the phone keeps its made chapters in (see FORK.md). Foundation only.
//
// `chapters.made.json` sits in the episode's download folder next to the audio, so removing the
// download, or filing a new file for the episode, removes it too. It is not in the download
// index and not in the storage sum (the sum is the audio's bytes).
import Foundation

public struct MadeChaptersFile: Codable, Sendable, Equatable {
  public static let currentVersion = 1
  public static let fileName = "chapters.made.json"

  public struct Entry: Codable, Sendable, Equatable {
    public var start: Double
    public var end: Double?
    public var title: String

    public init(start: Double, end: Double?, title: String) {
      self.start = start
      self.end = end
      self.title = title
    }
  }

  public var version: Int
  /// Always true: says these are the phone's guesses, not the feed's or the file's chapters.
  public var madeByPhone: Bool
  /// The audio file's SHA-256, so chapters made for another file are not used.
  public var sha256: String
  public var chapters: [Entry]

  public init(sha256: String, chapters: [Entry]) {
    version = Self.currentVersion
    madeByPhone = true
    self.sha256 = sha256
    self.chapters = chapters
  }

  public func encoded() -> Data? {
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]
    return try? encoder.encode(self)
  }

  /// The file's chapters, or nil when the bytes are not a made-chapters file of this version,
  /// are not marked as made by the phone, or are of another audio file.
  public static func read(_ data: Data, sha256: String) -> MadeChaptersFile? {
    guard let file = try? JSONDecoder().decode(MadeChaptersFile.self, from: data),
      file.version == currentVersion, file.madeByPhone, file.sha256 == sha256
    else { return nil }
    return file
  }

  /// The entries as the player's chapters, marked as made by the phone.
  public var asChapters: [Chapter] {
    ChapterList.tidy(
      chapters.map { Chapter(start: $0.start, end: $0.end, title: $0.title, made: true) })
  }
}
