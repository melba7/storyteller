import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// A break that begins with the show's own words before the ads ("We'll be right back").
final class AdLeadInTests: XCTestCase {
  /// Lines at the given seconds. Each word lasts half a second, so a line ends with its last word
  /// and what comes before the next line is a pause.
  private func spoken(_ lines: [(Double, String)], duration: Double = 400) -> Transcript {
    var words: [TranscriptWord] = []
    var made: [TranscriptLine] = []
    for (start, text) in lines {
      let pieces = text.split(separator: " ").map(String.init)
      for (n, piece) in pieces.enumerated() {
        words.append(
          TranscriptWord(text: piece, start: start + Double(n) / 2, end: start + Double(n + 1) / 2))
      }
      made.append(TranscriptLine(start: start, end: start + Double(pieces.count) / 2, text: text))
    }
    return Transcript(
      identity: makeTranscript([]).identity, duration: duration, lines: made, words: words)
  }

  private let talk = (90.0, "And that is what they told me about the river that night over there")
  private let ad = (112.0, "This podcast is supported by the museum down the road with many old paintings in it")
  private let more = (125.0, "Tickets for the winter show are on sale now at the door and online every single day")
  private let back = (140.0, "So where did the boat go after they had left it there")

  private func starts(_ lines: [(Double, String)], _ ranges: [AdRange]) -> [Double] {
    AdCleanup.run(ranges: ranges, transcript: spoken(lines)).map(\.start)
  }

  func testTheShowsFarewellAndItsMusicAreHeardForAFewSeconds() {
    // "We'll be right back." ends at 102 and the ad speaks at 112: music between them.
    let found = AdCleanup.run(
      ranges: [range(2, 4, .unsure)],
      transcript: spoken([talk, (100, "We'll be right back."), ad, more, back]))
    XCTAssertEqual(found.map(\.start), [104.75], "never later than this after the first word")
    XCTAssertEqual(
      found.first?.firstWords.hasPrefix("This podcast is supported"), true, "only what is skipped is quoted")
  }

  func testTheSkipBeginsAMomentBeforeTheFirstAdSpeaks() {
    let soon = (106.0, ad.1)
    XCTAssertEqual(
      starts([talk, (100, "We'll be right back."), soon, more, back], [range(2, 4, .unsure)]), [103])
    // With no pause to speak of it begins where the farewell ends.
    let atOnce = (102.5, ad.1)
    XCTAssertEqual(
      starts([talk, (100, "We'll be right back."), atOnce, more, back], [range(2, 4, .unsure)]), [102])
  }

  func testAFarewellOfTwoLines() {
    let lines = [talk, (100, "Stay with us."), (101.75, "More after this."), ad, more, back]
    XCTAssertEqual(starts(lines, [range(2, 5, .unsure)]), [104.75])
  }

  func testABreakThatBeginsWithAnAdBeginsBeforeItsFirstWord() {
    XCTAssertEqual(starts([talk, ad, more, back], [range(2, 3, .unsure)]), [111.75])
  }

  func testALongFarewellIsSkippedWithTheAds() {
    let long = (100.0, "Coming up we look at the river again and at the boat that was never found")
    XCTAssertEqual(starts([talk, long, ad, more, back], [range(2, 4, .unsure)]), [99.75])
  }

  func testALineThatSellsIsNoFarewell() {
    let sells = (100.0, "After this visit acme.com today.")
    XCTAssertEqual(starts([talk, sells, ad, more, back], [range(2, 4, .unsure)]), [99.75])
  }

  func testAFarewellBetweenTwoAdsIsSkippedWithThem() {
    let lines = [(80.0, ad.1), (100, "We'll be right back."), ad, more, back]
    XCTAssertEqual(
      starts(lines, [range(1, 1, kind: .promo, .unsure), range(2, 4, .unsure)]), [79.75, 99.75])
  }

  func testAFarewellAfterTheCreditsIsHeard() {
    let lines = [(80.0, talk.1), (100, "We'll be right back."), ad, more, back]
    XCTAssertEqual(
      starts(lines, [range(1, 1, kind: .credits, .unsure), range(2, 4, .unsure)]), [79.75, 104.75])
  }

  func testAFarewellWithNoAdAfterItStaysAsItWas() {
    let long = (100.0, "Stay with us")
    let after = (110.0, "Stay tuned")
    XCTAssertEqual(starts([talk, long, after, back], [range(2, 3, .unsure)]), [99.75])
  }

  func testAnAdThatWouldBecomeTooShortKeepsItsStart() {
    let short = (105.0, "This podcast is supported by the museum down the road there")
    let next = (111.0, back.1)
    XCTAssertEqual(starts([talk, (100, "We'll be right back."), short, next], [range(2, 3, .unsure)]), [99.75])
  }

  func testAtTheTopOfTheEpisodeTheSkipStartsAtZero() {
    XCTAssertEqual(starts([(3, "Stay tuned."), (15, ad.1), (30, more.1), (60, back.1)], [range(1, 3, .unsure)]), [0])
  }

  func testWordsThatOnlySayThatABreakComes() {
    for text in [
      "We'll be right back.", "More after the break.", "That story and more, after a short break.",
      "Stay with us.", "Coming up after this.", "A rabbi gets an invitation when we come back.",
      "Stay tuned for the following messages from our sponsors.", "More in a moment.", "Don’t go anywhere.",
    ] {
      XCTAssertTrue(AdSignals.leadsIntoBreak(text), text)
    }
    for text in [
      "We're back with Dana.", "It was after the war.", "More than a million people came.",
      "Come back tomorrow.", "Coming up after this, go to acme.com slash show.",
    ] {
      XCTAssertFalse(AdSignals.leadsIntoBreak(text), text)
    }
  }
}
