import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// The scorecard hears the pauses between the words, from the side files of the transcripts.
final class TeachingFolderWordsTests: XCTestCase {
  private let text = "[0:00:00.0] one two\n[0:00:10.5] three four\n"

  private func transcript(_ side: String?, asked: Bool = true) throws -> Transcript {
    let folder = try FolderWriter()
    defer { folder.remove() }
    try folder.write(
      "episodes.json",
      #"{"version": 1, "episodes": [{"id": "a", "feed": "f", "show": "S", "title": "T", "seconds": 20}]}"#)
    try folder.write("transcripts/a.txt", text)
    try folder.write("labels/a.json", labelJSON(segmentJSON(start: "0", end: "10.5")))
    if let side { try folder.write("transcripts/a.words.json", side) }
    var notes: [String] = []
    let found = try TeachingFolder.episodes(in: folder.url, wordTimes: asked, notes: &notes)
    XCTAssertEqual(notes, [])
    return try XCTUnwrap(found.first?.transcript)
  }

  private let side =
    #"{"version": 1, "duration": 20, "lines": [[0.04, 1.2], [10.54, 12]], "words": [[0.04, 0.5], [0.7, 1.2], [10.54, 11], [11.1, 12]]}"#

  func testTheTimesOfTheSideFileAreUsed() throws {
    let heard = try transcript(side)
    XCTAssertEqual(heard.words.map(\.text), ["one", "two", "three", "four"])
    XCTAssertEqual(heard.words.map(\.start), [0.04, 0.7, 10.54, 11.1])
    XCTAssertEqual(heard.words.map(\.end), [0.5, 1.2, 11, 12])
    XCTAssertEqual(heard.lines.map(\.start), [0.04, 10.54])
    XCTAssertEqual(heard.lines.map(\.end), [1.2, 12])
    XCTAssertEqual(heard.lines.map(\.text), ["one two", "three four"])
    XCTAssertEqual(heard.duration, 20)
  }

  func testWithoutASideFileThatFitsTheTextTheTimesAreSpreadOut() throws {
    let spread = try transcript(nil)
    XCTAssertEqual(spread.words.map(\.end), [5.25, 10.5, 15.25, 20])
    for bad in [
      "not json",
      #"{"version": 1, "lines": [[0.04, 1.2], [10.54, 12]], "words": [[0.04, 0.5]]}"#,
      #"{"version": 1, "lines": [[0.04, 1.2]], "words": [[0.04, 0.5], [0.7, 1.2], [10.54, 11], [11.1, 12]]}"#,
      #"{"version": 1, "lines": [[0.04, 1.2], [10.54]], "words": [[0.04, 0.5], [0.7, 1.2], [10.54, 11], [11.1, 12]]}"#,
      #"{"version": 1, "lines": [[0.04, 1.2], [10.54, 12]], "words": [[0.04, 0.5], [0.7, 0.1], [10.54, 11], [11.1, 12]]}"#,
    ] {
      XCTAssertEqual(try transcript(bad), spread, bad)
    }
  }

  func testOnlyWhoAsksGetsThem() throws {
    XCTAssertEqual(try transcript(side, asked: false), try transcript(nil))
  }
}
