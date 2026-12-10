import XCTest

@testable import PodcastDownloads

/// Leaving an episode to the Mac's copy for a few minutes, off Wi-Fi, before fetching it as it is.
final class DownloadAheadCopyWaitTests: XCTestCase {
  private let start = Date(timeIntervalSince1970: 1_700_000_000)

  private func item(_ id: String) -> DownloadAhead.Item {
    DownloadAhead.Item(id: id, url: "https://cdn.example.com/\(id).mp3")
  }

  private func entry(_ id: String, _ state: DownloadState = .queued) -> DownloadEntry {
    DownloadEntry(
      episodeId: id, url: "https://cdn.example.com/\(id).mp3", fileExtension: "mp3", state: state,
      automatic: true)
  }

  private func candidates(
    _ ids: [String], playing: String? = "now", entries: [DownloadEntry] = [],
    listed: Set<String>
  ) -> Set<String> {
    DownloadAhead.copyCandidates(
      upNext: ids.map { item($0) }, playingId: playing, entries: entries,
      listed: { listed.contains($0) })
  }

  // MARK: How long

  func testAnEpisodeWaitsForThreeMinutesFromTheFirstSight() {
    XCTAssertEqual(DownloadAhead.copyWaitLimit, 180)
    XCTAssertTrue(DownloadAhead.waitsForCopy(firstSeen: start, now: start))
    XCTAssertTrue(DownloadAhead.waitsForCopy(firstSeen: start, now: start + 179.9))
    XCTAssertFalse(DownloadAhead.waitsForCopy(firstSeen: start, now: start + 180))
    XCTAssertFalse(DownloadAhead.waitsForCopy(firstSeen: start, now: start + 3600))
  }

  func testAClockPutBackNeverMakesAWaitLonger() {
    XCTAssertFalse(DownloadAhead.waitsForCopy(firstSeen: start, now: start - 1))
  }

  // MARK: Which episodes

  func testAnEpisodeWithAListedCopyAndNoDownloadWaits() {
    XCTAssertEqual(candidates(["a", "b", "c"], listed: ["a", "c"]), ["a", "c"])
    XCTAssertEqual(candidates(["a", "b", "c"], listed: []), [])
  }

  func testAnEpisodeWithAnyDownloadDoesNotWait() {
    let states: [DownloadState] = [
      .queued, .downloading(bytes: 1, expected: 9), .failed(reason: "no"),
      .downloaded(
        file: "f.mp3", sha256: String(repeating: "a", count: 64), bytes: 10, date: start),
    ]
    for state in states {
      XCTAssertEqual(
        candidates(["a", "b"], entries: [entry("a", state)], listed: ["a", "b"]), ["b"])
    }
  }

  func testOnlyTheFirstThreePlacesWait() {
    let ids = ["a", "b", "c", "d", "e"]
    XCTAssertEqual(DownloadAhead.copyPlaces, 3)
    XCTAssertEqual(candidates(ids, listed: Set(ids)), ["a", "b", "c"])
  }

  func testThePlayingEpisodeAndASecondMentionTakeNoPlace() {
    XCTAssertEqual(
      candidates(["now", "a", "a", "b", "c", "d"], listed: ["now", "a", "b", "c", "d"]),
      ["a", "b", "c"])
  }

  func testTheCopyIsAskedForOnlyForTheEpisodesThatCouldWait() {
    var asked: [String] = []
    _ = DownloadAhead.copyCandidates(
      upNext: ["now", "a", "b", "c", "d"].map { item($0) }, playingId: "now",
      entries: [entry("b")], listed: { asked.append($0); return true })
    XCTAssertEqual(asked, ["a", "c"])
  }

  // MARK: The table

  func testTheWaitStartsAtTheFirstLookAndEndsThreeMinutesLater() {
    var waits = DownloadAhead.CopyWaits()
    let first = waits.look(candidates: ["a"], now: start)
    XCTAssertEqual(first.waiting, ["a"])
    XCTAssertEqual(first.endsAt, start + 180)
    // A later look does not start it over.
    let later = waits.look(candidates: ["a"], now: start + 100)
    XCTAssertEqual(later.waiting, ["a"])
    XCTAssertEqual(later.endsAt, start + 180)
    // Once the time is up it does not wait, and there is nothing to look at again.
    let over = waits.look(candidates: ["a"], now: start + 181)
    XCTAssertEqual(over.waiting, [])
    XCTAssertNil(over.endsAt)
  }

  func testTheNextLookIsAtTheEarliestEnd() {
    var waits = DownloadAhead.CopyWaits()
    _ = waits.look(candidates: ["a"], now: start)
    let answer = waits.look(candidates: ["a", "b"], now: start + 60)
    XCTAssertEqual(answer.waiting, ["a", "b"])
    XCTAssertEqual(answer.endsAt, start + 180)
    // After "a" has waited its time, "b" still has a minute left.
    let rest = waits.look(candidates: ["a", "b"], now: start + 190)
    XCTAssertEqual(rest.waiting, ["b"])
    XCTAssertEqual(rest.endsAt, start + 240)
  }

  func testNothingWaitsWithNoCandidates() {
    var waits = DownloadAhead.CopyWaits()
    XCTAssertEqual(
      waits.look(candidates: [], now: start), DownloadAhead.CopyWaits.Answer(waiting: [], endsAt: nil))
  }

  func testAnEpisodeThatStoppedWaitingAndComesBackHasUsedUpItsTimeAlready() {
    var waits = DownloadAhead.CopyWaits()
    _ = waits.look(candidates: ["a"], now: start)
    // On Wi-Fi nothing waits for a while, then mobile data again, after the three minutes.
    _ = waits.look(candidates: [], now: start + 120)
    XCTAssertEqual(waits.look(candidates: ["a"], now: start + 200).waiting, [])
  }

  // MARK: In the plan

  func testAnEpisodeThatWaitsIsPassedOverAndTheNextInLineStartsInItsPlace() {
    let ids = ["a", "b", "c"].map { item($0) }
    func plan(held: Set<String>) -> DownloadAhead.Plan {
      DownloadAhead.plan(
        upNext: ids, playingId: "now", entries: [], started: [], mayFetch: true,
        playingBusy: false, phoneFull: false, held: held)
    }
    // "a" waits for the Mac's copy: "b" starts now.
    XCTAssertEqual(plan(held: ["a"]).start, ["b"])
    // Its three minutes are up and it is no longer passed in `held`: it starts first.
    XCTAssertEqual(plan(held: []).start, ["a"])
  }
}
