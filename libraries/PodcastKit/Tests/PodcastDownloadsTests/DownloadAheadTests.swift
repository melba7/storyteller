import XCTest

@testable import PodcastDownloads

final class DownloadAheadTests: XCTestCase {
  private func item(_ id: String, url: String? = nil) -> DownloadAhead.Item {
    DownloadAhead.Item(id: id, url: url ?? "https://cdn.example.com/\(id).mp3")
  }

  private func entry(
    _ id: String, _ state: DownloadState = .queued, automatic: Bool = true, ahead: Bool = false
  ) -> DownloadEntry {
    DownloadEntry(
      episodeId: id, url: "https://cdn.example.com/\(id).mp3", fileExtension: "mp3", state: state,
      automatic: automatic, ahead: ahead)
  }

  private let filed = DownloadState.downloaded(
    file: "f.mp3", sha256: String(repeating: "a", count: 64), bytes: 10,
    date: Date(timeIntervalSince1970: 1_700_000_000))
  private let moving = DownloadState.downloading(bytes: 1, expected: 9)
  private let no = DownloadState.failed(reason: "no")

  private func plan(
    _ upNext: [DownloadAhead.Item], playing: String? = "now", entries: [DownloadEntry] = [],
    started: Set<String> = [], mayFetch: Bool = true, playingBusy: Bool = false,
    phoneFull: Bool = false
  ) -> DownloadAhead.Plan {
    DownloadAhead.plan(
      upNext: upNext, playingId: playing, entries: entries, started: started, mayFetch: mayFetch,
      playingBusy: playingBusy, phoneFull: phoneFull)
  }

  private let four = ["a", "b", "c", "d"]

  // MARK: What starts

  func testTheFirstEpisodeStartsOnMobileDataWithDownloadOnlyOnWiFiOff() {
    let mobile = DownloadAhead.mayFetch(
      onWiFi: false, hasConnection: true, wifiOnly: false, lowData: false)
    XCTAssertEqual(plan(four.map { item($0) }, mayFetch: mobile).start, ["a"])
  }

  func testNothingStartsOnMobileDataWithDownloadOnlyOnWiFiOn() {
    let mobile = DownloadAhead.mayFetch(
      onWiFi: false, hasConnection: true, wifiOnly: true, lowData: false)
    XCTAssertEqual(plan(four.map { item($0) }, mayFetch: mobile).start, [])
  }

  func testNothingStartsInLowDataMode() {
    let constrained = DownloadAhead.mayFetch(
      onWiFi: true, hasConnection: true, wifiOnly: false, lowData: true)
    XCTAssertEqual(plan(four.map { item($0) }, mayFetch: constrained).start, [])
    XCTAssertEqual(plan(four.map { item($0) }, mayFetch: !constrained).start, ["a"])
  }

  func testOnlyOneEpisodeStartsAtATime() {
    XCTAssertEqual(plan(four.map { item($0) }).start, ["a"])
    XCTAssertEqual(plan([item("a")]).start, ["a"])
    XCTAssertEqual(plan([]).start, [])
  }

  func testNothingStartsWhileTheEpisodeThatPlaysIsStillBeingSaved() {
    XCTAssertEqual(plan(four.map { item($0) }, playingBusy: true).start, [])
    XCTAssertEqual(plan(four.map { item($0) }, playingBusy: false).start, ["a"])
  }

  func testTheNextEpisodeStartsWhenTheOneBeforeItIsDownloaded() {
    XCTAssertEqual(plan(four.map { item($0) }, entries: [entry("a", filed)]).start, ["b"])
    XCTAssertEqual(
      plan(four.map { item($0) }, entries: [entry("a", filed, ahead: true)]).start, ["b"])
  }

  func testTheNextEpisodeStartsWhenTheOneBeforeItFailed() {
    XCTAssertEqual(plan(four.map { item($0) }, entries: [entry("a", no, ahead: true)]).start, ["b"])
  }

  func testNothingStartsWhileOneIsQueuedOrMoving() {
    for (name, state) in [("waiting", DownloadState.queued), ("moving", moving)] {
      XCTAssertEqual(
        plan(four.map { item($0) }, entries: [entry("a", state, ahead: true)]).start, [], name)
      // Whatever kind of download it is: the listener's own, one of a new episode.
      XCTAssertEqual(
        plan(four.map { item($0) }, entries: [entry("a", state, automatic: false)]).start, [], name)
      // And the same for the second place.
      XCTAssertEqual(
        plan(four.map { item($0) }, entries: [entry("a", filed), entry("b", state)]).start, [], name)
    }
    // One the player is fetching as it plays counts as well.
    var playThrough = entry("a", .downloading(bytes: 5, expected: nil), automatic: false)
    playThrough.playThrough = true
    XCTAssertEqual(plan(four.map { item($0) }, entries: [playThrough]).start, [])
  }

  func testNothingStartsWhileAnyEpisodeOfUpNextIsQueuedOrMovingWhereverItStands() {
    for state in [DownloadState.queued, moving] {
      // An ahead download moving for "b" while "a" is free: one at a time, so "a" waits.
      XCTAssertEqual(
        plan(four.map { item($0) }, entries: [entry("b", state, ahead: true)]).start, [])
      // Beyond the first two places as well, and whoever asked for it.
      XCTAssertEqual(
        plan(four.map { item($0) }, entries: [entry("d", state, automatic: false)]).start, [])
      XCTAssertEqual(
        plan(four.map { item($0) }, entries: [entry("c", state, ahead: true)]).start, [])
    }
    // What is not in Up Next, or is the episode that plays, does not stop the chain here.
    XCTAssertEqual(plan(four.map { item($0) }, entries: [entry("x", moving)]).start, ["a"])
    XCTAssertEqual(plan(four.map { item($0) }, entries: [entry("now", moving)]).start, ["a"])
    // Finished or failed ones do not run.
    XCTAssertEqual(plan(four.map { item($0) }, entries: [entry("c", filed)]).start, ["a"])
    XCTAssertEqual(plan(four.map { item($0) }, entries: [entry("c", no)]).start, ["a"])
  }

  func testADownloadThatWaitsForWiFiDoesNotHoldTheOthersUpOffWiFi() {
    // A new episode's automatic download of "b" waits for Wi-Fi: off Wi-Fi it moves no bytes.
    let waits = [entry("b", moving, automatic: true, ahead: false)]
    let upNext = four.map { item($0) }
    func offWiFi(wifiOnly: Bool = false, entries: [DownloadEntry]) -> [String] {
      DownloadAhead.plan(
        upNext: upNext, playingId: "now", entries: entries, started: [], mayFetch: true,
        playingBusy: false, phoneFull: false, onWiFi: false, wifiOnly: wifiOnly
      ).start
    }
    XCTAssertEqual(offWiFi(entries: waits), ["a"])
    // On Wi-Fi it is moving, so the others wait for it.
    XCTAssertEqual(plan(upNext, entries: waits).start, [])
    // A download ahead or one of the listener's own moves on mobile data, so it still holds up.
    XCTAssertEqual(offWiFi(entries: [entry("b", moving, automatic: true, ahead: true)]), [])
    XCTAssertEqual(offWiFi(entries: [entry("b", moving, automatic: false)]), [])
    // With "Download only on Wi-Fi" on, the listener's own waits too.
    XCTAssertFalse(
      DownloadAhead.chainIsBlocked(
        upNext: upNext, playingId: "now", entries: [entry("b", moving, automatic: false)],
        playingBusy: false, phoneFull: false, onWiFi: false, wifiOnly: true))
  }

  func testNeverMoreThanOneRunsAtOnce() {
    // Whatever the first three episodes have, a start is never added to a download that runs.
    let states: [DownloadState?] = [nil, .queued, moving, filed, no]
    for a in states {
      for b in states {
        for c in states {
          var entries: [DownloadEntry] = []
          for (id, state) in [("a", a), ("b", b), ("c", c)] {
            if let state { entries.append(entry(id, state, ahead: true)) }
          }
          let result = plan(four.map { item($0) }, entries: entries)
          XCTAssertLessThanOrEqual(result.start.count, 1)
          if entries.contains(where: { $0.state.isActive }) {
            XCTAssertEqual(result.start, [], "a download is running: \(entries)")
          }
        }
      }
    }
  }

  func testTheListenersOwnFinishedDownloadsTakeAPlaceToo() {
    XCTAssertEqual(
      plan(four.map { item($0) }, entries: [entry("a", filed, automatic: false)]).start, ["b"])
    XCTAssertEqual(
      plan(
        four.map { item($0) },
        entries: [entry("a", filed, automatic: false), entry("b", filed, automatic: true)]
      ).start, [])
  }

  func testWhatCannotBeFetchedIsSkippedAndTheNextOneTakesItsPlace() {
    let bad = [
      item("file-0123"), item("../x"), item(""), item("preview:1"),
      item("ftp", url: "ftp://cdn.example.com/a.mp3"), item("none", url: "not a web address"),
      item("local", url: "file:///var/mobile/a.mp3"), item("nohost", url: "https:///a.mp3"),
    ]
    XCTAssertEqual(plan(bad + four.map { item($0) }).start, ["a"])
    XCTAssertEqual(
      plan(bad + four.map { item($0) }, entries: [entry("a", filed), entry("b", filed)]).start, [])
    XCTAssertEqual(plan(bad).start, [])
  }

  func testTheEpisodeThatIsPlayingIsNeverFetchedAndAnEpisodeCountsOnce() {
    XCTAssertEqual(plan([item("now"), item("a"), item("a"), item("b")]).start, ["a"])
    // The second "a" is the same episode, so it is not a second place: "b" is the second.
    XCTAssertEqual(
      plan([item("now"), item("a"), item("a"), item("b"), item("c")], entries: [entry("a", filed)])
        .start, ["b"])
    XCTAssertEqual(
      plan(
        [item("now"), item("a"), item("a"), item("b"), item("c")],
        entries: [entry("a", filed), entry("b", filed)]
      ).start, [])
    XCTAssertEqual(plan([item("a"), item("now")], playing: nil).start, ["a"])
    XCTAssertEqual(
      plan([item("a"), item("now")], playing: nil, entries: [entry("a", filed)]).start, ["now"])
  }

  // MARK: Only the first two places

  func testTwoDownloadsAreAllThatIsFetchedAhead() {
    let queued = four.map { item($0) } + [item("e"), item("f")]
    XCTAssertEqual(plan(queued, entries: [entry("a", filed), entry("b", filed)]).start, [])
    XCTAssertEqual(
      plan(queued, entries: [entry("a", filed, ahead: true), entry("b", filed, ahead: true)]).start,
      [])
    // The second place is the next to start when the first is done and the second has nothing.
    XCTAssertEqual(plan(queued, entries: [entry("a", filed, ahead: true)]).start, ["b"])
    // One that is not in the first two is not looked at, even when the two before it are not
    // there to be fetched.
    XCTAssertEqual(plan(queued, entries: [entry("b", filed, ahead: true)]).start, ["a"])
  }

  func testOneThatLeftTheListDoesNotTakeAPlace() {
    let queued = four.map { item($0) }
    // "x" is no longer in Up Next (it is dropped by this same plan), so it takes up no place.
    let gone = [entry("x", filed, ahead: true), entry("b", filed, ahead: true)]
    XCTAssertEqual(plan(queued, entries: gone).start, ["a"])
    XCTAssertEqual(plan(queued, entries: gone + [entry("a", filed)]).start, [])
    XCTAssertEqual(plan(queued, entries: [entry("x", no, ahead: true)]).start, ["a"])
  }

  func testAFailedOneKeepsItsPlaceWhileItIsInUpNext() {
    let queued = four.map { item($0) }
    // One failed and one filed: both places are used, so the third in line is not tried.
    XCTAssertEqual(
      plan(queued, entries: [entry("a", no, ahead: true), entry("b", filed, ahead: true)]).start,
      [])
    XCTAssertEqual(plan(queued, entries: [entry("a", no, ahead: true)]).start, ["b"])
    XCTAssertEqual(
      plan(queued, entries: [entry("a", no, ahead: true), entry("b", no, ahead: true)]).start, [])
    XCTAssertEqual(plan(queued, entries: [entry("b", no, ahead: true)]).start, ["a"])
    // The one that is playing is not in the two, failed or not.
    XCTAssertEqual(plan(queued, playing: "a", entries: [entry("a", no, ahead: true)]).start, ["b"])
  }

  func testNothingStartsOnceThePhoneIsFull() {
    XCTAssertEqual(plan(four.map { item($0) }, phoneFull: true).start, [])
    let entries = [entry("a", filed, ahead: true), entry("b", filed, ahead: true)]
    let result = plan([item("c")], playing: "a", entries: entries, phoneFull: true)
    XCTAssertEqual(result, DownloadAhead.Plan(start: [], adopt: ["a"], drop: ["b"]))
  }

  func testAnAheadDownloadThatFailedForLackOfRoomSaysThePhoneIsFull() {
    let full = DownloadState.failed(reason: DownloadRecovery.phoneFullReason)
    XCTAssertTrue(DownloadAhead.phoneIsFull(in: [entry("a", full, ahead: true)]))
    XCTAssertTrue(DownloadAhead.phoneIsFull(in: [entry("a", filed), entry("b", full, ahead: true)]))
    // Other reasons, other states, and downloads that were never ahead do not say it.
    XCTAssertFalse(DownloadAhead.phoneIsFull(in: []))
    XCTAssertFalse(DownloadAhead.phoneIsFull(in: [entry("a", full)]))
    XCTAssertFalse(DownloadAhead.phoneIsFull(in: [entry("a", .failed(reason: "no"), ahead: true)]))
    XCTAssertFalse(DownloadAhead.phoneIsFull(in: [entry("a", filed, ahead: true)]))
    // The words come from the rule that makes them, not a copy.
    XCTAssertEqual(
      DownloadRecovery.decide(DownloadFailure(diskFull: true)),
      .fail(DownloadRecovery.phoneFullReason))
  }

  // MARK: Never started twice

  func testAnEpisodeStartedAheadBeforeIsNotStartedAgainAndKeepsItsPlace() {
    // Its file was deleted by the listener, so it has no entry. It is not fetched again, and it
    // still takes its place, so the third episode in line is not fetched in its stead.
    XCTAssertEqual(plan(four.map { item($0) }, started: ["a"]).start, ["b"])
    XCTAssertEqual(plan(four.map { item($0) }, started: ["a", "b"]).start, [])
    XCTAssertEqual(plan(four.map { item($0) }, started: ["b"]).start, ["a"])
  }

  func testAStartedEpisodeIsCountedOnceWithItsEntry() {
    let kept = [entry("a", filed, ahead: true)]
    XCTAssertEqual(plan(four.map { item($0) }, entries: kept, started: ["a"]).start, ["b"])
    XCTAssertEqual(
      plan(four.map { item($0) }, entries: [entry("a", moving, ahead: true)], started: ["a"]).start,
      [])
  }

  func testAStartedEpisodeThatLeftUpNextOrIsPlayingTakesUpNoPlace() {
    XCTAssertEqual(plan(four.map { item($0) }, started: ["x", "now"]).start, ["a"])
    // It comes back later: it is still not fetched again, and it takes its place.
    XCTAssertEqual(plan([item("x")] + four.map { item($0) }, started: ["x"]).start, ["a"])
    XCTAssertEqual(plan([item("x")] + four.map { item($0) }, started: ["x", "a"]).start, [])
  }

  // MARK: Ahead downloads that are played or no longer wanted

  func testAnAheadDownloadThatStartsPlayingIsNoLongerAhead() {
    let entries = [entry("a", filed, ahead: true), entry("b", filed, ahead: true)]
    let result = plan([item("b")], playing: "a", entries: entries)
    XCTAssertEqual(result.adopt, ["a"])
    XCTAssertEqual(result.drop, [])
    // A download that was never ahead is not touched.
    XCTAssertEqual(plan([], playing: "a", entries: [entry("a", filed)]).adopt, [])
  }

  func testAnAheadDownloadThatLeftUpNextIsDropped() {
    let entries = [
      entry("a", filed, ahead: true), entry("b", .downloading(bytes: 1, expected: 9), ahead: true),
      entry("c", .failed(reason: "no"), ahead: true), entry("d", filed, ahead: true),
    ]
    // Only "d" is still in Up Next; "a" is playing.
    let result = plan([item("d")], playing: "a", entries: entries)
    XCTAssertEqual(result.drop, ["b", "c"])
    XCTAssertEqual(plan([], playing: nil, entries: [entry("a", filed, ahead: true)]).drop, ["a"])
  }

  func testOnlyAheadDownloadsAreDropped() {
    let entries = [
      entry("a", filed, automatic: true), entry("b", filed, automatic: false),
      entry("c", .queued, automatic: true),
    ]
    XCTAssertEqual(plan([], entries: entries).drop, [])
  }

  func testDroppingAndAdoptingNeedNoNetwork() {
    let entries = [entry("a", filed, ahead: true), entry("b", filed, ahead: true)]
    let result = plan([item("c")], playing: "a", entries: entries, mayFetch: false)
    XCTAssertEqual(result, DownloadAhead.Plan(start: [], adopt: ["a"], drop: ["b"]))
  }

  func testDroppingAndAdoptingStillHappenWhileThePlayingEpisodeIsBeingSaved() {
    let entries = [entry("a", filed, ahead: true), entry("b", filed, ahead: true)]
    let result = plan([item("c")], playing: "a", entries: entries, playingBusy: true)
    XCTAssertEqual(result, DownloadAhead.Plan(start: [], adopt: ["a"], drop: ["b"]))
  }

  func testAnAheadDownloadThatIsStillInUpNextIsKept() {
    let kept = [entry("a", filed, ahead: true)]
    let result = plan(four.map { item($0) }, playing: "z", entries: kept)
    XCTAssertEqual(result, DownloadAhead.Plan(start: ["b"], adopt: [], drop: []))
  }
}
