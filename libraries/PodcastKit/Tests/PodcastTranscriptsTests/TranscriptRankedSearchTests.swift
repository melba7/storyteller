import XCTest

@testable import PodcastTranscripts

final class TranscriptRankedSearchTests: XCTestCase {
  private func lines(_ texts: [String]) -> [TranscriptLine] {
    texts.enumerated().map { TranscriptLine(start: Double($0.offset) * 10, end: Double($0.offset) * 10 + 9, text: $0.element) }
  }

  func testAPhraseRanksAboveTheWordsSaidApart() {
    let found = TranscriptSearch.ranked(
      "red fox",
      episodes: [
        (id: "apart", lines: lines(["fox and red", "red then fox", "the fox is red"])),
        (id: "phrase", lines: lines(["a red fox ran"])),
      ])
    XCTAssertEqual(found.map(\.episodeId), ["phrase", "apart"])
    XCTAssertEqual(found.map(\.phrase), [true, false])
    XCTAssertEqual(found.map(\.lines), [1, 3])
  }

  func testMoreMatchingLinesRankHigherAndTiesKeepTheirOrder() {
    let found = TranscriptSearch.ranked(
      "banana",
      episodes: [
        (id: "one", lines: lines(["banana"])),
        (id: "none", lines: lines(["apple"])),
        (id: "five", lines: lines(Array(repeating: "banana bread", count: 5))),
        (id: "alsoOne", lines: lines(["x", "banana split"])),
      ])
    XCTAssertEqual(found.map(\.episodeId), ["five", "one", "alsoOne"])
    XCTAssertEqual(found[0].lines, 5)
    XCTAssertEqual(found[0].hits.map(\.start), [0, 10, 20])
    XCTAssertEqual(found[2].hits.first?.before, "x")
  }

  func testAShortQueryFindsNothing() {
    XCTAssertTrue(TranscriptSearch.ranked("ab", episodes: [(id: "a", lines: lines(["ab ab"]))]).isEmpty)
  }
}
