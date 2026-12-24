import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// The local finders with the ad net: it finds the ads alone, and what the phone remembers, asks
/// and keeps as a maybe goes by it.
final class LocalAdsNetTests: XCTestCase {
  private let local = LocalAds(net: AdNetMaker.net)

  private func lines(_ texts: [String]) -> [NumberedLine] {
    texts.enumerated().map {
      NumberedLine(
        number: $0.offset + 1, start: Double($0.offset) * 6, end: Double($0.offset) * 6 + 6,
        text: $0.element)
    }
  }

  private func ad(_ start: Double, _ end: Double) -> FoundAd {
    FoundAd(
      start: start, end: end, kind: .ad, advertiser: "", confidence: .sure, firstWords: "")
  }

  func testTheNetFindsTheAds() {
    let found = local.ranges(lines: lines(["talk", "mattress", "mattress", "mattress", "talk"]))
    XCTAssertEqual(found.map { [$0.startLine, $0.endLine] }, [[2, 4]])
    XCTAssertEqual(found.map(\.kind), [.ad])
    XCTAssertEqual(found.map(\.confidence), [.sure])
  }

  func testABreakLongerThanAnAdMayBeIsNotLost() {
    // 6 minutes and 12 seconds of ads in one run: 62 lines of 6 seconds, with talk around them.
    let texts = ["talk", "talk"] + [String](repeating: "mattress", count: 62) + ["talk", "talk"]
    let ranges = local.ranges(lines: lines(texts))
    XCTAssertEqual(ranges.map { [$0.startLine, $0.endLine] }, [[3, 50], [51, 64]])
    let words = texts.enumerated().map {
      TranscriptWord(
        text: $0.element, start: Double($0.offset) * 6, end: Double($0.offset) * 6 + 5.5)
    }
    let transcript = Transcript(
      identity: makeTranscript([]).identity, duration: 396,
      lines: words.map { TranscriptLine(start: $0.start, end: $0.end + 0.5, text: $0.text) },
      words: words)
    let found = AdJoin.join(local.ads(transcript: transcript))
    XCTAssertEqual(found.map(\.start), [11.75])
    XCTAssertEqual(found.map(\.end), [383.75])
  }

  func testTheWordRulesTakeNoPart() {
    let sponsor = "This show is sponsored by Casper, use code NAP for percent off at casper.com."
    XCTAssertEqual(LocalAds().ranges(lines: lines(["talk", sponsor, "talk"])).count, 1)
    XCTAssertEqual(local.ranges(lines: lines(["talk", sponsor, "talk"])), [])
  }

  // MARK: The remembered ads

  private func remembered(_ ads: [FoundAd], provisional: [FoundAd] = []) -> KnownAdUse {
    var use = KnownAdUse()
    use.ads = ads + provisional
    use.provisional = provisional
    return use
  }

  func testARememberedAdCountsOnlyWhereTheNetFoundNothing() {
    let use = remembered([ad(10, 40), ad(95, 130), ad(131, 160), ad(300, 330)])
    XCTAssertEqual(local.counted(use, beside: [ad(100, 130)]), [ad(10, 40), ad(300, 330)])
    XCTAssertEqual(local.counted(use, beside: []), use.ads)
    XCTAssertEqual(
      LocalAds().counted(use, beside: [ad(100, 130)]), use.ads, "without the net all of them count")
  }

  func testAGuessedEndCountsInAnyCase() {
    let use = remembered([], provisional: [ad(50, 80)])
    XCTAssertEqual(local.counted(use, beside: [ad(50, 60)]), [ad(50, 80)])
  }

  // MARK: Questions and maybes

  private let unsure = ["talk", "talk", "maybe", "maybe", "maybe", "talk", "talk", "mattress", "mattress", "talk"]

  func testTheNetAsksAboutWhatItWasHalfSureOf() {
    // The half sure lines would be an ad with these settings, so they are asked about only when
    // they are in none.
    let asked = local.questions(
      lines: lines(unsure), show: nil, duration: nil, outside: [ad(42, 54)], source: "word-model")
    XCTAssertEqual(asked.map { [$0.start, $0.end] }, [[12, 30]])
    XCTAssertEqual(asked.map(\.confidence), [.guess])
    XCTAssertEqual(asked.map(\.source), ["word-model"])
    XCTAssertEqual(
      local.questions(
        lines: lines(unsure), show: nil, duration: nil, outside: [ad(0, 60)], source: "word-model"), [])
  }

  func testWeakSpansLieOutsideTheAds() {
    let weak = local.weakSpans(
      lines: lines(unsure), show: nil, duration: nil, outside: [ad(42, 54)], source: "word-model")
    XCTAssertEqual(weak.map(\.confidence), [.guess])
    XCTAssertTrue(weak.allSatisfy { $0.end <= 42 && $0.start >= 6 }, "\(weak)")
  }

  func testWithNoModelNothingIsAsked() {
    XCTAssertTrue(local.givesChances)
    XCTAssertFalse(LocalAds().givesChances)
    XCTAssertEqual(
      LocalAds().questions(lines: lines(unsure), show: nil, duration: nil, outside: [], source: "x"), [])
    XCTAssertEqual(
      LocalAds().weakSpans(lines: lines(unsure), show: nil, duration: nil, outside: [], source: "x"), [])
  }
}
