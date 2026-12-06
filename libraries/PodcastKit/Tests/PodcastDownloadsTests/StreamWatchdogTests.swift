import XCTest

@testable import PodcastDownloads

final class StreamWatchdogTests: XCTestCase {
  private func decide(
    wants: Bool = true, uses: Bool = true, waiting: Bool = true, moved: Bool = false,
    connected: Bool = true
  ) -> Bool {
    StreamWatchdog.shouldFallBack(
      wantsToPlay: wants, usesDownload: uses, waiting: waiting, clockMoved: moved,
      hasConnection: connected)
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

  func testTheClockMovedOnlyByHalfASecondOrMore() {
    XCTAssertFalse(StreamWatchdog.clockMoved(from: 100, to: 100.2))
    XCTAssertTrue(StreamWatchdog.clockMoved(from: 100, to: 100.5))
    XCTAssertTrue(StreamWatchdog.clockMoved(from: 100, to: 90))
  }
}
