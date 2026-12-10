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

  private let filed = DownloadState.downloaded(
    file: "f.mp3", sha256: String(repeating: "a", count: 64), bytes: 10,
    date: Date(timeIntervalSince1970: 1_700_000_000))
  private let four = ["a", "b", "c", "d"]

  private func plan(
    _ ids: [String], playing: String? = "now", entries: [DownloadEntry] = [],
    held: Set<String> = [], waiting: Set<String> = [], copiesRead: Bool = true,
    playingBusy: Bool = false
  ) -> DownloadAhead.Plan {
    DownloadAhead.plan(
      upNext: ids.map { item($0) }, playingId: playing, entries: entries, started: [],
      mayFetch: true, playingBusy: playingBusy, phoneFull: false, held: held, waiting: waiting,
      copiesRead: copiesRead)
  }

  func testAnEpisodeThatWaitsIsNotStartedAndTheNextInLineStartsInTheOtherPlace() {
    // "a" waits for the Mac's copy: it keeps its place, and "b" starts in the second.
    XCTAssertEqual(plan(four, waiting: ["a"]).start, ["b"])
    // Its three minutes are up and it is no longer passed in `waiting`: it starts first.
    XCTAssertEqual(plan(four, waiting: []).start, ["a"])
  }

  func testAnEpisodeThatWaitsKeepsItsPlaceSoTheThirdInLineIsNeverFetched() {
    // Both places are waited for: nothing starts, and "c" is not fetched in their stead.
    XCTAssertEqual(plan(four, waiting: ["a", "b"]).start, [])
    // One waits and the other is done: both places are used.
    XCTAssertEqual(plan(four, entries: [entry("b", filed)], waiting: ["a"]).start, [])
    XCTAssertEqual(plan(four, entries: [entry("a", filed)], waiting: ["b"]).start, [])
    // One waits and the other has failed: it keeps its place too.
    XCTAssertEqual(
      plan(four, entries: [entry("b", .failed(reason: "no"))], waiting: ["a"]).start, [])
  }

  func testAHeldEpisodeStillTakesNoPlaceWhileAnotherOneWaits() {
    // "a" is the Mac's (no place), "b" waits (place one), so "c" starts in place two.
    XCTAssertEqual(plan(four, held: ["a"], waiting: ["b"]).start, ["c"])
    // Held wins when an episode is both: it takes no place.
    XCTAssertEqual(plan(four, held: ["a"], waiting: ["a"]).start, ["b"])
    XCTAssertEqual(
      plan(four, entries: [entry("b", filed)], held: ["a"], waiting: ["a"]).start, ["c"])
  }

  func testAWaitingEpisodeThatIsNotInTheFirstPlacesChangesNothing() {
    XCTAssertEqual(plan(four, waiting: ["d"]).start, ["a"])
    XCTAssertEqual(plan(four, waiting: ["not in up next"]).start, ["a"])
  }

  // MARK: The Mac's files are not read yet

  func testNothingStartsWhileTheMacsFilesAreNotRead() {
    XCTAssertEqual(plan(four, copiesRead: false).start, [])
    XCTAssertEqual(plan(four, copiesRead: true).start, ["a"])
  }

  func testAdoptingAndDroppingStillHappenWhileTheMacsFilesAreNotRead() {
    var playing = entry("a", filed)
    playing.ahead = true
    var gone = entry("b", filed)
    gone.ahead = true
    let entries = [playing, gone]
    XCTAssertEqual(
      plan(["c"], playing: "a", entries: entries, copiesRead: false),
      DownloadAhead.Plan(start: [], adopt: ["a"], drop: ["b"]))
  }

  // MARK: When the clock starts

  func testTheClockDoesNotStartWhileSomethingBlocksTheChain() {
    var waits = DownloadAhead.CopyWaits()
    let blocked = waits.look(candidates: ["a"], now: start, blocked: true)
    // It still waits for its copy, but there is no end to look at yet.
    XCTAssertEqual(blocked.waiting, ["a"])
    XCTAssertNil(blocked.endsAt)
    // An hour later, when it is its turn, it gets its three minutes.
    let turn = waits.look(candidates: ["a"], now: start + 3600, blocked: false)
    XCTAssertEqual(turn.waiting, ["a"])
    XCTAssertEqual(turn.endsAt, start + 3780)
    XCTAssertEqual(waits.look(candidates: ["a"], now: start + 3781).waiting, [])
  }

  func testAClockThatStartedKeepsRunningWhileSomethingBlocksTheChain() {
    var waits = DownloadAhead.CopyWaits()
    _ = waits.look(candidates: ["a"], now: start, blocked: false)
    let during = waits.look(candidates: ["a"], now: start + 100, blocked: true)
    XCTAssertEqual(during.waiting, ["a"])
    XCTAssertEqual(during.endsAt, start + 180)
    XCTAssertEqual(waits.look(candidates: ["a"], now: start + 181, blocked: true).waiting, [])
  }

  func testTheClockStartsOnlyForTheEpisodesLookedAtWhileTheChainIsFree() {
    var waits = DownloadAhead.CopyWaits()
    _ = waits.look(candidates: ["a"], now: start, blocked: false)
    // "b" shows up while the chain is blocked: only "a" has a clock.
    let answer = waits.look(candidates: ["a", "b"], now: start + 60, blocked: true)
    XCTAssertEqual(answer.waiting, ["a", "b"])
    XCTAssertEqual(answer.endsAt, start + 180)
  }

  // MARK: What blocks the chain

  private func blocked(
    _ ids: [String] = ["a", "b", "c"], playing: String? = "now", entries: [DownloadEntry] = [],
    playingBusy: Bool = false, phoneFull: Bool = false
  ) -> Bool {
    DownloadAhead.chainIsBlocked(
      upNext: ids.map { item($0) }, playingId: playing, entries: entries,
      playingBusy: playingBusy, phoneFull: phoneFull)
  }

  func testTheChainIsBlockedWhileThePlayingEpisodeIsBeingSavedOrThePhoneIsFull() {
    XCTAssertFalse(blocked())
    XCTAssertTrue(blocked(playingBusy: true))
    XCTAssertTrue(blocked(phoneFull: true))
  }

  func testTheChainIsBlockedWhileAnEpisodeOfUpNextIsQueuedOrMoving() {
    for state in [DownloadState.queued, .downloading(bytes: 1, expected: 9)] {
      // Wherever it stands in Up Next, and whoever asked for it.
      XCTAssertTrue(blocked(entries: [entry("a", state)]))
      XCTAssertTrue(blocked(entries: [entry("c", state)]))
      XCTAssertTrue(blocked(["a", "b", "c", "d", "e"], entries: [entry("e", state)]))
    }
    for state in [filed, .failed(reason: "no")] {
      XCTAssertFalse(blocked(entries: [entry("a", state)]))
    }
  }

  func testAMovingDownloadOutsideUpNextOrOfThePlayingEpisodeDoesNotBlockTheChainHere() {
    XCTAssertFalse(blocked(entries: [entry("x", .queued)]))
    XCTAssertFalse(blocked(entries: [entry("now", .queued)]))
  }

  // MARK: Which episodes, with the same test as the plan

  func testWhatCannotBeFetchedTakesNoPlaceAmongTheCandidates() {
    let bad = [
      DownloadAhead.Item(id: "file-0123", url: "https://cdn.example.com/f.mp3"),
      DownloadAhead.Item(id: "../x", url: "https://cdn.example.com/x.mp3"),
      DownloadAhead.Item(id: "preview:1", url: "https://cdn.example.com/p.mp3"),
      DownloadAhead.Item(id: "ftp", url: "ftp://cdn.example.com/a.mp3"),
      DownloadAhead.Item(id: "none", url: "not a web address"),
    ]
    let ids = ["a", "b", "c", "d"]
    var asked: [String] = []
    let found = DownloadAhead.copyCandidates(
      upNext: bad + ids.map { item($0) }, playingId: "now", entries: [],
      listed: { asked.append($0); return true })
    // The first three places that the plan would take, not three that include the unusable.
    XCTAssertEqual(found, ["a", "b", "c"])
    XCTAssertEqual(asked, ["a", "b", "c"])
  }
}
