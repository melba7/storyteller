import XCTest

@testable import PodcastChapters

final class MadeChaptersFileTests: XCTestCase {
  let file = MadeChaptersFile(
    sha256: "abc",
    chapters: [
      .init(start: 0, end: 300, title: "The garden"),
      .init(start: 300, end: nil, title: "Engines"),
    ])

  func testItIsReadBackAsWritten() throws {
    let data = try XCTUnwrap(file.encoded())
    XCTAssertEqual(MadeChaptersFile.read(data, sha256: "abc"), file)
  }

  func testItSaysItWasMadeByThePhone() throws {
    XCTAssertTrue(file.madeByPhone)
    XCTAssertEqual(file.version, MadeChaptersFile.currentVersion)
    let text = String(decoding: try XCTUnwrap(file.encoded()), as: UTF8.self)
    XCTAssertTrue(text.contains("\"madeByPhone\":true"))
  }

  func testAnotherAudioFilesChaptersAreNotUsed() throws {
    let data = try XCTUnwrap(file.encoded())
    XCTAssertNil(MadeChaptersFile.read(data, sha256: "other"))
  }

  func testAnotherVersionOrAnUnmarkedFileIsNotUsed() throws {
    var newer = file
    newer.version = 3
    XCTAssertNil(MadeChaptersFile.read(try XCTUnwrap(newer.encoded()), sha256: "abc"))
    var unmarked = file
    unmarked.madeByPhone = false
    XCTAssertNil(MadeChaptersFile.read(try XCTUnwrap(unmarked.encoded()), sha256: "abc"))
    XCTAssertNil(MadeChaptersFile.read(Data("nope".utf8), sha256: "abc"))
  }

  func testTheChaptersAreMarkedAsMade() {
    let chapters = file.asChapters
    XCTAssertEqual(chapters.map(\.title), ["The garden", "Engines"])
    XCTAssertEqual(chapters.map(\.start), [0, 300])
    XCTAssertTrue(chapters.allSatisfy(\.made))
    XCTAssertFalse(Chapter(start: 0, title: "Real").made)
  }

  func testAVersionOneFileLoadsAsFallbackTitled() throws {
    let old = """
      {"version":1,"madeByPhone":true,"sha256":"abc","chapters":[{"start":0,"end":300,"title":"The garden"},\
      {"start":300,"title":"Engines"}]}
      """
    let read = try XCTUnwrap(MadeChaptersFile.read(Data(old.utf8), sha256: "abc"))
    XCTAssertFalse(read.titledByModel)
    XCTAssertEqual(read.attempts, 0)
    XCTAssertNil(read.adsFingerprint)
    XCTAssertEqual(read.chapters.count, 2)
  }

  func testTheTitleMarkAttemptsAndFingerprintAreKept() throws {
    let made = MadeChaptersFile(
      sha256: "abc", chapters: file.chapters, titledByModel: true, attempts: 2,
      adsFingerprint: "1:10-70")
    let read = try XCTUnwrap(MadeChaptersFile.read(try XCTUnwrap(made.encoded()), sha256: "abc"))
    XCTAssertEqual(read, made)
  }

  func testRetitlingNeedsFallbackTitlesAFreeModelAndFewerThanThreeAttempts() {
    var made = file
    XCTAssertTrue(made.needsRetitling(modelAvailable: true))
    XCTAssertFalse(made.needsRetitling(modelAvailable: false))
    made.attempts = 2
    XCTAssertTrue(made.needsRetitling(modelAvailable: true))
    made.attempts = 3
    XCTAssertFalse(made.needsRetitling(modelAvailable: true))
    made.attempts = 0
    made.titledByModel = true
    XCTAssertFalse(made.needsRetitling(modelAvailable: true))
  }

  func testTheFingerprintChangesWithTheAdsNotTheirOrder() {
    let a = MadeChaptersFile.fingerprint(of: [(start: 10.2, end: 70.4), (start: 600, end: 660)])
    let swapped = MadeChaptersFile.fingerprint(of: [(start: 600, end: 660), (start: 10.2, end: 70.4)])
    XCTAssertEqual(a, swapped)
    XCTAssertEqual(a, MadeChaptersFile.fingerprint(of: [(start: 10, end: 70), (start: 600, end: 660)]))
    XCTAssertNotEqual(a, MadeChaptersFile.fingerprint(of: [(start: 10, end: 70)]))
    XCTAssertNotEqual(a, MadeChaptersFile.fingerprint(of: [(start: 10, end: 75), (start: 600, end: 660)]))
    XCTAssertEqual(MadeChaptersFile.fingerprint(of: []), "0:")
  }
}
