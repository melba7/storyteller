import XCTest

@testable import PodcastDownloads

final class RetryBudgetTests: XCTestCase {
  /// What the downloader asks: the rule's answer for a dropped connection with this budget.
  private func answer(_ budget: RetryBudget) -> RecoveryAction {
    DownloadRecovery.decide(
      DownloadFailure(urlErrorCode: -1005, hasResumeData: true, attempts: budget.attempts))
  }

  func testAFreshDownloadHasUsedNothing() {
    XCTAssertEqual(RetryBudget().attempts, 0)
  }

  func testManyDropsStillResumeWhenBytesArriveBetweenThem() {
    var budget = RetryBudget()
    for stretch in 1...8 {
      budget.wrote(Int64(stretch) * 10_000_000)
      XCTAssertEqual(answer(budget), .resume, "drop \(stretch)")
      budget.failed()
    }
  }

  func testFourDropsInARowWithNothingBetweenThemFail() {
    var budget = RetryBudget()
    budget.wrote(5_000_000)
    for drop in 1...3 {
      XCTAssertEqual(answer(budget), .resume, "drop \(drop)")
      budget.failed()
    }
    XCTAssertEqual(answer(budget), .fail("No connection, tap to try again"))
  }

  func testFourDropsWithNoByteAtAllFail() {
    var budget = RetryBudget()
    for drop in 1...3 {
      XCTAssertEqual(answer(budget), .resume, "drop \(drop)")
      budget.failed()
    }
    XCTAssertEqual(answer(budget), .fail("No connection, tap to try again"))
  }

  func testBytesGiveAllTheRetriesBack() {
    var budget = RetryBudget()
    for _ in 1...3 { budget.failed() }
    XCTAssertEqual(budget.attempts, 3)
    budget.wrote(1)
    XCTAssertEqual(budget.attempts, 0)
    XCTAssertEqual(answer(budget), .resume)
  }

  func testATryThatOnlyGetsAsFarAsBeforeGivesNothingBack() {
    var budget = RetryBudget()
    budget.wrote(10_000_000)
    budget.failed()
    // Started again from the beginning, and cut off at the same place.
    budget.wrote(4_000_000)
    budget.wrote(10_000_000)
    XCTAssertEqual(budget.attempts, 1)
    budget.failed()
    XCTAssertEqual(budget.attempts, 2)
  }

  func testAStartAgainThatGoesFurtherThanEverBeforeGivesTheRetriesBack() {
    var budget = RetryBudget()
    budget.wrote(10_000_000)
    budget.failed()
    budget.failed()
    budget.wrote(10_000_001)
    XCTAssertEqual(budget.attempts, 0)
  }
}
