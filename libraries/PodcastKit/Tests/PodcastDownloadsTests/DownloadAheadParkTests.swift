import XCTest

@testable import PodcastDownloads

/// The playing episode's own download gets the whole line: an ahead download that is already
/// moving is parked while it runs, and starts again afterwards.
final class DownloadAheadParkTests: XCTestCase {
  private func item(_ id: String) -> DownloadAhead.Item {
    DownloadAhead.Item(id: id, url: "https://cdn.example.com/\(id).mp3")
  }

  private func entry(
    _ id: String, _ state: DownloadState = .queued, automatic: Bool = true, ahead: Bool = true
  ) -> DownloadEntry {
    DownloadEntry(
      episodeId: id, url: "https://cdn.example.com/\(id).mp3", fileExtension: "mp3", state: state,
      automatic: automatic, ahead: ahead)
  }

  private let moving = DownloadState.downloading(bytes: 5, expected: 9)

  private func plan(
    _ upNext: [String], entries: [DownloadEntry], started: Set<String> = [],
    playingBusy: Bool = false, parked: Set<String> = []
  ) -> DownloadAhead.Plan {
    DownloadAhead.plan(
      upNext: upNext.map { item($0) }, playingId: "now", entries: entries, started: started,
      mayFetch: true, playingBusy: playingBusy, phoneFull: false, parked: parked)
  }

  // MARK: What is parked

  func testAnActiveAheadDownloadOfAnotherEpisodeIsParked() {
    XCTAssertTrue(DownloadAhead.parks(entry("a", moving), playingId: "now"))
    XCTAssertTrue(DownloadAhead.parks(entry("a", .queued), playingId: "now"))
  }

  func testThePlayingEpisodesOwnDownloadIsNotParked() {
    XCTAssertFalse(DownloadAhead.parks(entry("now", moving), playingId: "now"))
  }

  func testOnlyAnAheadDownloadIsParked() {
    XCTAssertFalse(DownloadAhead.parks(entry("a", moving, ahead: false), playingId: "now"))
    XCTAssertFalse(
      DownloadAhead.parks(entry("a", moving, automatic: false, ahead: false), playingId: "now"))
  }

  func testAFinishedOrFailedDownloadIsNotParked() {
    let done = DownloadState.downloaded(
      file: "f.mp3", sha256: String(repeating: "a", count: 64), bytes: 10, date: Date())
    XCTAssertFalse(DownloadAhead.parks(entry("a", done), playingId: "now"))
    XCTAssertFalse(DownloadAhead.parks(entry("a", .failed(reason: "no")), playingId: "now"))
  }

  // MARK: Starting again

  func testAParkedEpisodeStartsAgainOnceThePlayingEpisodeIsSaved() {
    // It has an entry and was started before, which keep any other episode from starting.
    let entries = [entry("a")]
    XCTAssertEqual(plan(["a", "b"], entries: entries, started: ["a"]).start, [])
    XCTAssertEqual(
      plan(["a", "b"], entries: entries, started: ["a"], parked: ["a"]).start, ["a"])
  }

  func testNothingStartsWhileThePlayingEpisodeIsStillBeingSaved() {
    let entries = [entry("a")]
    XCTAssertEqual(
      plan(["a", "b"], entries: entries, started: ["a"], playingBusy: true, parked: ["a"]),
      DownloadAhead.Plan())
  }

  func testAParkedDownloadDoesNotHoldTheChainUp() {
    let upNext = ["a", "b"].map { item($0) }
    let entries = [entry("a")]
    XCTAssertTrue(
      DownloadAhead.chainIsBlocked(
        upNext: upNext, playingId: "now", entries: entries, playingBusy: false, phoneFull: false))
    XCTAssertFalse(
      DownloadAhead.chainIsBlocked(
        upNext: upNext, playingId: "now", entries: entries, playingBusy: false, phoneFull: false,
        parked: ["a"]))
  }

  func testAnotherQueuedDownloadStillHoldsTheChainUpWhileAParkedOneWaits() {
    let upNext = ["a", "b"].map { item($0) }
    XCTAssertTrue(
      DownloadAhead.chainIsBlocked(
        upNext: upNext, playingId: "now", entries: [entry("a"), entry("b", moving)],
        playingBusy: false, phoneFull: false, parked: ["a"]))
  }

  func testAParkedEpisodeThatLeftUpNextIsTakenBackAndNotStarted() {
    let result = plan(["b"], entries: [entry("a")], started: ["a"], parked: ["a"])
    XCTAssertEqual(result.drop, ["a"])
    XCTAssertEqual(result.start, ["b"])
  }

  func testNothingParkedMeansThePlanIsAsBefore() {
    XCTAssertEqual(plan(["a", "b"], entries: []).start, ["a"])
    XCTAssertEqual(plan(["a", "b"], entries: [entry("a", moving)]).start, [])
  }
}
