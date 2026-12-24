import Foundation
import Testing

@testable import PodcastAds

/// The ad an episode ended with: its Undo follows the listener into the next episode.
struct EndSkipTests {
  private let ad = FoundAd(
    start: 1700, end: 1765, kind: .ad, advertiser: "A", confidence: .sure, firstWords: "")

  private func end(target: Double = 1764.95, skippedAt: Double, now: Double) -> EndSkip? {
    EndSkip(
      episodeId: "e1", last: (AdSkip(ad: ad, target: target), skippedAt), duration: 1765, now: now)
  }

  @Test func anEpisodeThatEndedRightAfterASkipKeepsIt() {
    let kept = end(skippedAt: 100, now: 100.4)
    #expect(kept?.episodeId == "e1")
    #expect(kept?.skip.ad == ad)
    #expect(kept?.startedAt == 100.4)
  }

  @Test func aSkipWithAFewSecondsOfTheEpisodeAfterItCountsToo() {
    #expect(end(target: 1758, skippedAt: 100, now: 107) != nil)
  }

  @Test func aSkipLongBeforeTheEndDoesNot() {
    #expect(end(target: 1700, skippedAt: 100, now: 109) == nil)
    #expect(EndSkip(episodeId: "e1", last: nil, duration: 1765, now: 100) == nil)
  }

  @Test func aStreamMayTakeAWhileToReachItsEnd() {
    #expect(end(skippedAt: 100, now: 125) != nil)
    #expect(end(skippedAt: 100, now: 131) == nil)
  }

  @Test func withNoKnownLengthOnlyTheTimeCounts() {
    let last = (skip: AdSkip(ad: ad, target: 1765), at: 100.0)
    #expect(EndSkip(episodeId: "e1", last: last, duration: nil, now: 107) != nil)
    #expect(EndSkip(episodeId: "e1", last: last, duration: nil, now: 109) == nil)
  }

  @Test func theUndoCountsAsLongAsItIsOffered() throws {
    let kept = try #require(end(skippedAt: 100, now: 100.4))
    #expect(kept.counts(now: 110, within: EndSkip.noteSeconds))
    // A tap in the last moment still counts.
    #expect(kept.counts(now: 112, within: EndSkip.noteSeconds))
    #expect(!kept.counts(now: 113, within: EndSkip.noteSeconds))
    // The locked phone offers it for a minute.
    #expect(kept.counts(now: 160, within: SkipNotice.seconds))
  }

  @Test func theNoteOfTheNextEpisodesFirstAdWaitsForThisOne() throws {
    let kept = try #require(end(skippedAt: 99.8, now: 100))
    #expect(kept.wait(forSkipAt: 100) == 10)
    #expect(kept.wait(forSkipAt: 104) == 6)
    #expect(kept.wait(forSkipAt: 110) == 0)
    #expect(kept.wait(forSkipAt: 200) == 0)
  }

  @Test func theLockedPhoneNamesTheShowItBelongsTo() {
    #expect(
      SkipNotice.endTitle(kind: .ad, seconds: 65, show: "The Rivers")
        == "Skipped last ad of The Rivers (1:05)")
    #expect(SkipNotice.endTitle(kind: .promo, seconds: 21, show: " ") == "Skipped last promo (0:21)")
    #expect(
      SkipNotice.endTitle(kind: .credits, seconds: 21, show: "The Rivers")
        == "Skipped credits of The Rivers (0:21)")
    #expect(SkipNotice.endTitle(kind: .ownPlug, seconds: .nan, show: "") == "Skipped last host plug")
  }
}
