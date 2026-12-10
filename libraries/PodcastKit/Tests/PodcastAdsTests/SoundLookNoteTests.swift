import XCTest

@testable import PodcastAds

/// The note a finished look for sounds leaves next to a download's audio, and when it says the
/// file need not be read again.
final class SoundLookNoteTests: XCTestCase {
  private var folder: URL!
  private let sha = String(repeating: "ab", count: 32)
  private let library = String(repeating: "cd", count: 32)

  override func setUpWithError() throws { folder = try temporaryFolder() }
  override func tearDown() { try? FileManager.default.removeItem(at: folder) }

  private func note(
    sha: String? = nil, library: String? = nil, finders: [String] = ["own-sound", "repeat-sound"]
  ) -> SoundLookNote {
    SoundLookNote(sha256: sha ?? self.sha, library: library ?? self.library, finders: finders)
  }

  func testTheSameSoundsAndFindersNeedNoNewRead() {
    XCTAssertTrue(
      note().stillGood(sha256: sha, library: library, finders: ["own-sound", "repeat-sound"]))
  }

  func testTheOrderOfTheFindersDoesNotMatter() {
    XCTAssertTrue(
      note().stillGood(sha256: sha, library: library, finders: ["repeat-sound", "own-sound"]))
    XCTAssertEqual(note(finders: ["b", "a", "b"]).finders, ["a", "b"])
  }

  func testANewSoundsFileNeedsANewRead() {
    let other = String(repeating: "ef", count: 32)
    XCTAssertFalse(
      note().stillGood(sha256: sha, library: other, finders: ["own-sound", "repeat-sound"]))
    XCTAssertFalse(
      note().stillGood(sha256: sha, library: "", finders: ["own-sound", "repeat-sound"]))
  }

  func testAnotherSetOfFindersNeedsANewRead() {
    XCTAssertFalse(note().stillGood(sha256: sha, library: library, finders: ["own-sound"]))
    XCTAssertFalse(
      note().stillGood(
        sha256: sha, library: library, finders: ["own-sound", "repeat-sound", "joints"]))
    XCTAssertFalse(note().stillGood(sha256: sha, library: library, finders: []))
    XCTAssertTrue(
      note(finders: []).stillGood(sha256: sha, library: library, finders: []))
  }

  func testAnotherFileNeedsANewRead() {
    let other = String(repeating: "01", count: 32)
    XCTAssertFalse(
      note().stillGood(sha256: other, library: library, finders: ["own-sound", "repeat-sound"]))
  }

  func testAnOtherVersionNeedsANewRead() {
    var old = note()
    old.version = SoundLookNote.currentVersion + 1
    XCTAssertFalse(
      old.stillGood(sha256: sha, library: library, finders: ["own-sound", "repeat-sound"]))
  }

  func testTheFindersAreNotWorkedOutWhenTheSoundsDiffer() {
    var asked = false
    func finders() -> [String] {
      asked = true
      return []
    }
    XCTAssertFalse(note().stillGood(sha256: sha, library: "", finders: finders()))
    XCTAssertFalse(asked)
    XCTAssertTrue(note(finders: []).stillGood(sha256: sha, library: library, finders: finders()))
    XCTAssertTrue(asked)
  }

  func testNothingIsNotedWhenNothingWouldBeRead() {
    XCTAssertFalse(note(library: "", finders: []).readsFile)
    XCTAssertTrue(note(library: library, finders: []).readsFile)
    XCTAssertTrue(note(library: "", finders: ["joints"]).readsFile)
  }

  func testTheNoteIsKeptNextToTheAudioUnderTheFilesSha() throws {
    let store = AdsStore(folder: folder, sha256: sha)
    XCTAssertNil(store.loadSoundLook())
    try store.saveSoundLook(note())
    let file = folder.appendingPathComponent("\(sha).sounds.json")
    XCTAssertTrue(FileManager.default.fileExists(atPath: file.path))
    XCTAssertEqual(store.loadSoundLook(), note())
  }

  func testANoteOfAnotherFileOrANoteThatCannotBeReadIsNothing() throws {
    let store = AdsStore(folder: folder, sha256: sha)
    let other = String(repeating: "01", count: 32)
    // A note under this file's name that says it is of another file.
    try AdsStore(folder: folder, sha256: other).saveSoundLook(note(sha: other))
    try FileManager.default.moveItem(
      at: folder.appendingPathComponent("\(other).sounds.json"), to: store.soundLookURL)
    XCTAssertNil(store.loadSoundLook())
    try Data("not json".utf8).write(to: store.soundLookURL)
    XCTAssertNil(store.loadSoundLook())
  }

  func testDeletingTheFolderOfTheDownloadDeletesTheNote() throws {
    let store = AdsStore(folder: folder, sha256: sha)
    try store.saveSoundLook(note())
    try FileManager.default.removeItem(at: folder)
    XCTAssertNil(store.loadSoundLook())
  }
}
