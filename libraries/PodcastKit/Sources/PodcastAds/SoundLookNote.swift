// LOFI-FORK: the note a finished look for sounds leaves next to a download's audio (see FORK.md).
import Foundation

/// What a finished look through a download's audio file for sounds was made with, saved as
/// `<sha256>.sounds.json` in the download's folder next to the audio, so deleting the download
/// deletes it. The look reads the whole file, so a later launch skips it while the note still says
/// that the same sounds and finders would look again (`stillGood`).
public struct SoundLookNote: Codable, Sendable, Equatable {
  public static let currentVersion = 1

  public var version: Int
  /// The audio file that was looked through.
  public var sha256: String
  /// The SHA-256 of the taught sounds file that was installed, or "" when none was. It lasts
  /// between launches, as a count of installs does not.
  public var library: String
  /// The new finders that took part in the look, by name, in alphabetical order.
  public var finders: [String]

  public init(sha256: String, library: String, finders: [String]) {
    self.version = Self.currentVersion
    self.sha256 = sha256
    self.library = library
    self.finders = Self.names(finders)
  }

  /// Whether a look made with these sounds and finders reads the file at all. With no taught
  /// sounds and no new finder it returns before opening it, so there is nothing to note.
  public var readsFile: Bool { !library.isEmpty || !finders.isEmpty }

  /// Whether the look need not be made again: the note is of this file and was made with the same
  /// taught sounds and the same finders. `finders` is worked out only when the rest matches.
  public func stillGood(
    sha256: String, library: String, finders: @autoclosure () -> [String]
  ) -> Bool {
    version == Self.currentVersion && self.sha256 == sha256 && self.library == library
      && self.finders == Self.names(finders())
  }

  private static func names(_ finders: [String]) -> [String] { Array(Set(finders)).sorted() }
}

extension AdsStore {
  /// Where the note of a finished look for sounds is kept: `<sha256>.sounds.json`.
  var soundLookURL: URL { folder.appendingPathComponent("\(sha256).sounds.json") }

  public func saveSoundLook(_ note: SoundLookNote) throws {
    try Self.encoder.encode(note).write(to: soundLookURL, options: .atomic)
  }

  /// The note, or nil when there is none, it cannot be read, or it is of another file or version.
  public func loadSoundLook() -> SoundLookNote? {
    guard let data = try? Data(contentsOf: soundLookURL),
      let note = try? JSONDecoder().decode(SoundLookNote.self, from: data),
      note.version == SoundLookNote.currentVersion, note.sha256 == sha256
    else { return nil }
    return note
  }
}
