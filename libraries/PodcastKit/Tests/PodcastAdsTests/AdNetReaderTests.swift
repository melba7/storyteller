import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// The ad net with the ad reader beside it: both have a say about every line.
final class AdNetReaderTests: XCTestCase {
  private let lines = AdReaderTests.lines
  private let reader = AdReader(data: AdReaderFixture.data)!
  private let net = AdNetMaker.net

  /// The net with the reader beside it. The reader is told the name of the show "s".
  private var both: AdNet {
    var both = net
    both.reader = reader
    both.nameOf = { $0 == "s" ? AdReaderFixture.show : nil }
    return both
  }

  private func shares(_ row: [Float]) -> [Double] {
    let powers = row.prefix(5).map { exp(Double($0)) }
    return powers.map { $0 / powers.reduce(0, +) }
  }

  /// The chances of the two weighed as the file of the reader says (0.6 for the reader).
  private func weighed(_ mine: [Float], _ its: [Float]) -> [Double] {
    let powers = zip(shares(mine), shares(its)).map { pow($0, 0.4) * pow($1, 0.6) }
    return powers.map { $0 / powers.reduce(0, +) }
  }

  func testTheReaderHasItsShare() throws {
    let mine = net.scores(lines: lines, show: "s", duration: 150)
    let its = try XCTUnwrap(reader.scores(lines: lines, name: AdReaderFixture.show, duration: 150))
    let found = both.probabilities(lines: lines, show: "s", duration: 150)
    XCTAssertEqual(found.count, lines.count)
    for (row, expected) in zip(found, zip(mine, its).map(weighed)) {
      for (a, b) in zip(row, expected) { XCTAssertEqual(a, b, accuracy: 0.0001) }
    }
  }

  func testAShowWithNoNameIsReadWithoutOne() throws {
    let mine = net.scores(lines: lines, show: nil, duration: 150)
    let its = try XCTUnwrap(reader.scores(lines: lines, name: nil, duration: 150))
    for show in [nil, "x"] {
      let found = both.probabilities(lines: lines, show: show, duration: 150)
      for (row, expected) in zip(found, zip(mine, its).map(weighed)) {
        for (a, b) in zip(row, expected) { XCTAssertEqual(a, b, accuracy: 0.0001) }
      }
    }
  }

  func testTheReaderIsToldWhatWasSaidBefore() throws {
    let reader = try XCTUnwrap(AdReader(data: AdReaderSaidFixture.data))
    var both = net
    both.reader = reader
    both.said = AdReaderTests.said
    let mine = net.scores(lines: lines, show: AdReaderSaidFixture.show, duration: 150)
    let its = try XCTUnwrap(
      reader.scores(lines: lines, name: nil, duration: 150) {
        AdReaderTests.said.facts(of: $0, show: AdReaderSaidFixture.show)
      })
    let found = both.probabilities(lines: lines, show: AdReaderSaidFixture.show, duration: 150)
    for (row, expected) in zip(found, zip(mine, its).map(weighed)) {
      for (a, b) in zip(row, expected) { XCTAssertEqual(a, b, accuracy: 0.0001) }
    }
    both.said = SaidBefore()
    XCTAssertNotEqual(both.probabilities(lines: lines, show: AdReaderSaidFixture.show, duration: 150), found)
  }

  func testTheFindersAreToldOnlyWhenTheReaderMakesUseOfIt() {
    var asked = 0
    let said = { () -> SaidBefore in
      asked += 1
      return AdReaderTests.said
    }
    var local = LocalAds(net: both)
    XCTAssertEqual(local.told(said).net?.said.episodes, [])
    XCTAssertNil(LocalAds().told(said).net)
    XCTAssertEqual(asked, 0)
    local.net?.reader = AdReader(data: AdReaderSaidFixture.data)
    XCTAssertEqual(local.told(said).net?.said.episodes, AdReaderTests.said.episodes)
    XCTAssertEqual(asked, 1)
  }

  func testTheScoresOfTheEndsAreWeighedToo() {
    let row = AdNetSpans.mix([1, 2, 3, 4, 5, 10, -10], [5, 4, 3, 2, 1, 0, 20], share: 0.25)
    XCTAssertEqual(row.count, 7)
    XCTAssertEqual(row[5], 7.5, accuracy: 0.0001)
    XCTAssertEqual(row[6], -2.5, accuracy: 0.0001)
    let large = AdNetSpans.mix([400, 0, 0, 0, 0, 0, 0], [0, 400, 0, 0, 0, 0, 0], share: 0.5)
    XCTAssertEqual(large.prefix(3), [-200, -200, -400], "no chance is too small to be weighed")
  }

  func testTheAdsOfBothAreCutAsTheReadersFileSays() throws {
    let mine = net.scores(lines: lines, show: "s", duration: 150)
    let its = try XCTUnwrap(reader.scores(lines: lines, name: AdReaderFixture.show, duration: 150))
    let rows = zip(mine, its).map { AdNetSpans.mix($0, $1, share: 0.6) }
    let settings = AdNetSpans.Settings(bias: 0.5, enter: 3, leave: 2, edge: 1, sure: 0.85)
    XCTAssertEqual(reader.spans, settings)
    XCTAssertEqual(
      both.spans(lines: lines, show: "s", duration: 150),
      AdNetSpans.find(rows: rows, lines: lines, settings: settings))
  }

  func testWithNoAnswerOfTheReadersTheNetSpeaksAlone() async {
    let (both, net, lines) = (both, net, lines)
    let task = Task.detached { () -> Bool in
      while !Task.isCancelled { await Task.yield() }
      return both.probabilities(lines: lines, show: nil, duration: nil)
        == net.probabilities(lines: lines, show: nil, duration: nil)
    }
    task.cancel()
    let same = await task.value
    XCTAssertTrue(same)
  }
}
