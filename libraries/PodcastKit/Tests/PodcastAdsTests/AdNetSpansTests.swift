import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// How the ad net's scores become ads: whole breaks are weighed, not single lines.
final class AdNetSpansTests: XCTestCase {
  private let settings = AdNetSpans.Settings(bias: 0, enter: 1, leave: 3, edge: 1, sure: 0.85)

  private func runs(
    _ ad: [Double], first: [Int: Double] = [:], last: [Int: Double] = [:], growing: Bool = false
  ) -> [ClosedRange<Int>] {
    AdNetSpans.runs(
      ad: ad, first: ad.indices.map { first[$0] ?? 0 }, last: ad.indices.map { last[$0] ?? 0 },
      settings: settings, growing: growing)
  }

  func testAStretchThatBringsMoreThanItsEndsCostIsAnAd() {
    XCTAssertEqual(runs([-4, -4, 3, 3, 3, -4, -4]), [2...4])
    XCTAssertEqual(runs([-4, -4, -4]), [])
    XCTAssertEqual(runs([]), [])
  }

  func testOneOddLineInTheShowIsNoAd() {
    XCTAssertEqual(runs([-4, -4, 3, -4, -4]), [])
  }

  func testOneOddLineInAnAdDoesNotEndIt() {
    XCTAssertEqual(runs([-4, 3, 3, -3, 3, 3, -4]), [1...5])
  }

  func testAWeakLeadInThatLooksLikeAFirstLineBelongsToItsAd() {
    XCTAssertEqual(runs([-4, -1, 3, 3, 3, -4], first: [1: 2]), [1...4])
    XCTAssertEqual(runs([-4, -1, 3, 3, 3, -4]), [2...4])
  }

  func testAnAdMayRunToTheEndOfTheLines() {
    // It has brought 2 so far, which would not pay for its end.
    XCTAssertEqual(runs([-4, -4, 1.5, 1.5]), [2...3])
    XCTAssertEqual(runs([3]), [0...0])
  }

  func testWhileTheEpisodeIsStillHeardAnOpenAdHasToBringMore() {
    // The words stop here so far: two lines that may be an ad are not enough, four are.
    XCTAssertEqual(runs([-4, -4, 1.5, 1.5], growing: true), [])
    XCTAssertEqual(runs([-4, -4, 1.5, 1.5, 1.5, 1.5], growing: true), [2...5])
    // Two weak lines of the show behind an ad do not go with it, and its end is known.
    XCTAssertEqual(runs([3, 3, 3, 0.5, 0.5], last: [2: 2], growing: false), [0...4])
    XCTAssertEqual(runs([3, 3, 3, 0.5, 0.5], last: [2: 2], growing: true), [0...2])
    // An ad whose last line looks like one costs what its end costs.
    XCTAssertEqual(runs([-4, 1.5, 1.5], last: [2: 3], growing: true), [1...2])
  }

  func testTwoBreaksWithTheShowBetweenThem() {
    XCTAssertEqual(runs([3, 3, 3, -4, -4, -4, 3, 3, 3, -4]), [0...2, 6...8])
  }

  // MARK: The kinds

  private func row(_ kind: Int, _ chance: Double = 0.96) -> [Float] {
    (0..<5).map { Float(log($0 == kind ? chance : (1 - chance) / 4)) } + [0, 0]
  }

  private func find(_ rows: [[Float]]) -> [AdWordModel.Span] {
    let lines = rows.indices.map {
      NumberedLine(
        number: $0 + 1, line: TranscriptLine(start: Double($0) * 10, end: Double($0) * 10 + 9, text: "words"))
    }
    return AdNetSpans.find(rows: rows, lines: lines, settings: settings)
  }

  func testABreakIsCutIntoItsKindsAndCreditsAreNoAd() {
    let found = find([row(4), row(4), row(0), row(1), row(1), row(2), row(2), row(0), row(0)])
    XCTAssertEqual(found.map(\.sort), ["intro_credits", "sponsor", "network_promo"])
    XCTAssertEqual(found.map(\.firstLine), [1, 4, 6])
    XCTAssertEqual(found.map(\.lastLine), [2, 5, 7])
    XCTAssertEqual(found.dropFirst().map(\.sure), [true, true])
  }

  func testAWeakAdIsNotSure() {
    let found = find([row(0), row(1, 0.6), row(1, 0.6), row(1, 0.6), row(1, 0.6), row(1, 0.6), row(0)])
    XCTAssertEqual(found.map(\.sure), [false])
  }

  func testRowsThatDoNotFitTheLinesGiveNothing() {
    XCTAssertEqual(AdNetSpans.find(rows: [row(1)], lines: [], settings: settings), [])
    XCTAssertEqual(find([[1, 2]]), [])
  }

  func testSettingsThatAreNoNumbersAreNotUsed() {
    XCTAssertTrue(settings.isUsable)
    var broken = settings
    broken.leave = .nan
    XCTAssertFalse(broken.isUsable)
  }
}
