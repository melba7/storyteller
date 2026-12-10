import XCTest

@testable import PodcastDownloads

final class RemovalSweepTests: XCTestCase {
  func testEveryListedTaskIsCancelledWhenNothingWasLaunchedSinceTheRemoval() {
    XCTAssertEqual(RemovalSweep.tasksToCancel(listed: [4, 7], launchedSince: nil), [4, 7])
  }

  func testTheTaskOfADownloadAskedForSinceTheRemovalIsKept() {
    XCTAssertEqual(RemovalSweep.tasksToCancel(listed: [4, 9], launchedSince: 9), [4])
    XCTAssertEqual(RemovalSweep.tasksToCancel(listed: [9], launchedSince: 9), [])
  }

  func testATaskLaunchedSinceThatTheSessionDoesNotListYetChangesNothing() {
    XCTAssertEqual(RemovalSweep.tasksToCancel(listed: [4], launchedSince: 9), [4])
    XCTAssertEqual(RemovalSweep.tasksToCancel(listed: [Int](), launchedSince: 9), [])
  }
}
