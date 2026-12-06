import XCTest

@testable import PodcastDownloads

final class StreamWatchdogTests: XCTestCase {
  private func decide(
    wants: Bool = true, uses: Bool = true, waiting: Bool = true, moved: Bool = false,
    beyond: Bool = true, connected: Bool = true
  ) -> Bool {
    StreamWatchdog.shouldFallBack(
      wantsToPlay: wants, usesDownload: uses, waiting: waiting, clockMoved: moved,
      beyondDownload: beyond, hasConnection: connected)
  }

  func testAPlayerStillWaitingWithItsClockUnmovedFallsBack() {
    XCTAssertTrue(decide())
  }

  func testNothingHappensWhenAnyOfTheConditionsIsMissing() {
    XCTAssertFalse(decide(wants: false))
    XCTAssertFalse(decide(uses: false))
    // Playing or paused, not waiting for bytes.
    XCTAssertFalse(decide(waiting: false))
    XCTAssertFalse(decide(moved: true))
  }

  func testWithNoNetworkTheWaitGoesOn() {
    XCTAssertFalse(decide(connected: false))
  }

  /// A slow start (mobile data, a slow server) waits for the very next bytes of the download: the
  /// plain address would be just as slow and skips no ad, so the wait goes on.
  func testASlowStartWaitingForTheNextBytesKeepsWaiting() {
    XCTAssertFalse(decide(beyond: false))
    XCTAssertFalse(StreamWatchdog.waitsBeyondDownload(waitingAt: [], available: 0))
    XCTAssertFalse(StreamWatchdog.waitsBeyondDownload(waitingAt: [0], available: 0))
    XCTAssertFalse(StreamWatchdog.waitsBeyondDownload(waitingAt: [0, 300_000], available: 300_000))
    // A request a little ahead of the download is reached in a moment.
    XCTAssertFalse(
      StreamWatchdog.waitsBeyondDownload(
        waitingAt: [300_000 + StreamWatchdog.aheadBytes], available: 300_000))
  }

  /// A resume far into the episode (or a file whose index is at its end) waits for bytes the
  /// download has not reached: the plain address asks for them at once.
  func testAWaitFarPastTheDownloadFallsBack() {
    XCTAssertTrue(
      StreamWatchdog.waitsBeyondDownload(waitingAt: [0, 40_000_000], available: 2_000_000))
    XCTAssertTrue(
      StreamWatchdog.waitsBeyondDownload(
        waitingAt: [300_001 + StreamWatchdog.aheadBytes], available: 300_000))
  }

  func testTheClockMovedOnlyByHalfASecondOrMore() {
    XCTAssertFalse(StreamWatchdog.clockMoved(from: 100, to: 100.2))
    XCTAssertTrue(StreamWatchdog.clockMoved(from: 100, to: 100.5))
    XCTAssertTrue(StreamWatchdog.clockMoved(from: 100, to: 90))
  }
}
