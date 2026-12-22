import Foundation
import Testing

@testable import PodcastAds

/// What the locked phone says after a skip, and how long the skip can be taken back from there.
struct SkipNoticeTests {
  @Test func itNamesWhatWasSkippedAndHowLongItWas() {
    #expect(SkipNotice.title(kind: .ad, seconds: 65) == "Skipped ad (1:05)")
    #expect(SkipNotice.title(kind: .promo, seconds: 21.4) == "Skipped promo (0:21)")
    #expect(SkipNotice.title(kind: .ownPlug, seconds: 22) == "Skipped host plug (0:22)")
    #expect(SkipNotice.title(kind: .credits, seconds: 3725) == "Skipped credits (1:02:05)")
  }

  @Test func aLengthThatIsNoNumberIsLeftOut() {
    #expect(SkipNotice.title(kind: .ad, seconds: .nan) == "Skipped ad")
    #expect(SkipNotice.title(kind: .ad, seconds: -4) == "Skipped ad")
    #expect(SkipNotice.title(kind: .ad, seconds: 0.2) == "Skipped ad")
    #expect(SkipNotice.title(kind: .ad, seconds: 0.7) == "Skipped ad")
  }

  private let ad = FoundAd(
    start: 10, end: 35, kind: .ad, advertiser: "A", confidence: .sure, firstWords: "")

  @Test func theLockedPhoneHasLongerToTakeASkipBack() {
    var skipper = AdSkipper(file: nil, settings: AdSkipSettings())
    skipper.noteSkip(AdSkip(ad: ad, target: 35), now: 100)
    #expect(skipper.undoSkip(now: 140) == nil)
    #expect(skipper.undoSkip(now: 140, within: SkipNotice.seconds)?.ad == ad)
    #expect(skipper.undoSkip(now: 141, within: SkipNotice.seconds) == nil)
  }

  @Test func aNoticeThatIsStillThereCanAlwaysTakeItBack() {
    var skipper = AdSkipper(file: nil, settings: AdSkipSettings())
    skipper.noteSkip(AdSkip(ad: ad, target: 35), now: 100)
    #expect(skipper.undoSkip(now: 9000, within: .infinity)?.ad == ad)
  }

  @Test func afterThatTheSkipStays() {
    var skipper = AdSkipper(file: nil, settings: AdSkipSettings())
    skipper.noteSkip(AdSkip(ad: ad, target: 35), now: 100)
    #expect(skipper.undoSkip(now: 163, within: SkipNotice.seconds) == nil)
  }
}
