import XCTest

@testable import PodcastDownloads

/// The episodes the Mac is preparing a copy of (`held`) in the plan for downloading ahead.
final class DownloadAheadHeldTests: XCTestCase {
  private func item(_ id: String) -> DownloadAhead.Item {
    DownloadAhead.Item(id: id, url: "https://cdn.example.com/\(id).mp3")
  }

  private func entry(_ id: String, _ state: DownloadState = .queued, ahead: Bool = true)
    -> DownloadEntry
  {
    DownloadEntry(
      episodeId: id, url: "https://cdn.example.com/\(id).mp3", fileExtension: "mp3", state: state,
      automatic: true, ahead: ahead)
  }

  private let filed = DownloadState.downloaded(
    file: "f.mp3", sha256: String(repeating: "a", count: 64), bytes: 10,
    date: Date(timeIntervalSince1970: 1_700_000_000))

  private func plan(
    _ upNext: [String], held: Set<String>, playing: String? = "now", entries: [DownloadEntry] = [],
    started: Set<String> = []
  ) -> DownloadAhead.Plan {
    DownloadAhead.plan(
      upNext: upNext.map { item($0) }, playingId: playing, entries: entries, started: started,
      mayFetch: true, playingBusy: false, phoneFull: false, held: held)
  }

  private let four = ["a", "b", "c", "d"]

  func testAHeldEpisodeIsNotStartedAndTheNextInLineIsFetchedInstead() {
    XCTAssertEqual(plan(four, held: ["a"]).start, ["b"])
    XCTAssertEqual(plan(four, held: ["b"]).start, ["a"])
    XCTAssertEqual(plan(four, held: ["a", "b"]).start, ["c"])
  }

  func testAHeldEpisodeIsPassedOverOneLookAfterAnotherAsTheOthersFinish() {
    // First look: "a" is held, so "b" starts. Then "b" is filed: "c" is the second place.
    XCTAssertEqual(plan(four, held: ["a"]).start, ["b"])
    XCTAssertEqual(plan(four, held: ["a"], entries: [entry("b", filed)]).start, ["c"])
    // "c" is filed too: two places are used and "d" is not looked at.
    XCTAssertEqual(
      plan(four, held: ["a"], entries: [entry("b", filed), entry("c", filed)]).start, [])
  }

  func testNothingStartsWhenEveryEpisodeIsHeld() {
    XCTAssertEqual(plan(four, held: Set(four)), DownloadAhead.Plan())
  }

  func testWithNothingHeldThePlanIsAsBefore() {
    XCTAssertEqual(plan(four, held: []).start, ["a"])
    XCTAssertEqual(plan(four, held: ["not in up next"]).start, ["a"])
  }

  func testAHeldEpisodeTakesNoPlaceAmongTheTwo() {
    // The first place is done, so the second is next: the held "b" is passed over and "c" gets it.
    let entries = [entry("a", filed)]
    XCTAssertEqual(plan(four, held: ["b"], entries: entries).start, ["c"])
    // With "c" done as well, both places are used and "d" waits.
    XCTAssertEqual(plan(four, held: ["b"], entries: entries + [entry("c", filed)]).start, [])
  }

  func testAnEpisodeIsFetchedOnceItIsNoLongerHeld() {
    // The wait is over (2 hours passed, or the Mac took the entry back): the next look starts it.
    XCTAssertEqual(plan(four, held: ["a"], started: ["b", "c"]).start, [])
    XCTAssertEqual(plan(["a", "d"], held: []).start, ["a"])
  }

  func testAnAheadDownloadOfAHeldEpisodeIsKeptAdoptedOrDroppedAsAnyOther() {
    let entries = [entry("a")]
    // Still in Up Next: it stays, and it is the one in progress, so nothing else starts.
    XCTAssertEqual(plan(four, held: ["a"], entries: entries), DownloadAhead.Plan())
    // Finished, it keeps its place among the two, and the next one starts.
    XCTAssertEqual(
      plan(four, held: ["a"], entries: [entry("a", filed)]), DownloadAhead.Plan(start: ["b"]))
    // Playing now: it becomes the listener's.
    XCTAssertEqual(plan(["b"], held: ["a"], playing: "a", entries: entries).adopt, ["a"])
    // Gone from Up Next and never started: it is taken back.
    XCTAssertEqual(plan(["b"], held: ["a"], entries: entries).drop, ["a"])
  }
}
