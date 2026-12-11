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
    newer.version = 2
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
}
