import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// The net weighs every line, so its first and its last line stay: the rules that mend the lines of
/// a model that answers in words take no part with it.
final class LocalAdsNetEdgeTests: XCTestCase {
  /// The start and end of the ads in lines of eight seconds each, without a pause between words.
  private func edges(_ texts: [String], net: Bool = true) -> [[Double]] {
    var words: [TranscriptWord] = []
    var lines: [TranscriptLine] = []
    for (at, text) in texts.enumerated() {
      let spoken = text.split(separator: " ")
      let start = Double(at) * 8 + 10
      let each = 8 / Double(spoken.count)
      for (k, word) in spoken.enumerated() {
        words.append(
          TranscriptWord(
            text: String(word), start: start + Double(k) * each, end: start + Double(k + 1) * each))
      }
      lines.append(TranscriptLine(start: start, end: start + 8, text: text))
    }
    let transcript = Transcript(
      identity: makeTranscript([]).identity, duration: 200, lines: lines, words: words)
    let ads: [FoundAd]
    if net {
      ads = LocalAds(net: AdNetMaker.net).ads(transcript: transcript)
    } else {
      let sold = texts.indices.filter { texts[$0].contains("mattress") }
      ads = AdCleanup.run(
        ranges: [
          AdRange(
            startLine: sold[0] + 1, endLine: sold[sold.count - 1] + 1, advertiser: "", kind: .ad,
            confidence: .sure)
        ], transcript: transcript)
    }
    return ads.map { [$0.start.rounded(), $0.end.rounded()] }
  }

  private let offer = "This mattress is at casper.com with the code NAP."

  func testAnAdThatWelcomesYouIsNotCutShort() {
    // "Welcome to" is what a host says when the show is back, and what an ad for a show says too.
    let texts = [
      "We talk.", offer, "What a mattress.", "Welcome to the mattress hour.",
      "Every mattress, every week.", "We talk.",
    ]
    XCTAssertEqual(edges(texts), [[18, 50]])
    XCTAssertEqual(edges(texts, net: false), [[18, 34]], "a model's answer is")
  }

  func testTheShowsOwnAddressAfterAnAdIsHeard() {
    let texts = ["We talk.", offer, "What a mattress.", "Our show is at example.com slash talk.", "We talk."]
    XCTAssertEqual(edges(texts), [[18, 34]])
    XCTAssertEqual(edges(texts, net: false), [[18, 42]], "a model's answer is carried on")
  }

  func testALineThatHoldsTheAdsLastWordsAndTheShowsFirstIsCut() {
    let last = "Sleep on a mattress tonight. And we're back with Dana."
    XCTAssertEqual(edges(["We talk.", offer, last, "We talk."]), [[18, 31]])
  }

  func testAFirstLineIsNotCutAtItsLeadIn() {
    let first = "Every story and every mattress you heard on this show this year was made possible by you."
    let texts = ["We talk.", first, offer, "We talk."]
    XCTAssertEqual(edges(texts), [[18, 34]])
  }
}
