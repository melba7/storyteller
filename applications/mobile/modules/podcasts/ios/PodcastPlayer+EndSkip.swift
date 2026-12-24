// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The Undo of an ad that was skipped at the end of an episode, once the next episode of Up Next
// has started. The listener goes back to the episode that ended, at the ad, which is played this
// time, and the episode that had started returns to the top of Up Next with the place it had. How
// long it is offered is `EndSkip` in PodcastAds; the loaded episode's own Undo is in
// PodcastPlayer+Ads.swift.

import Foundation
import PodcastAds
import PodcastPlayback
import PodcastTranscripts

/// An episode that ended with a skipped ad, and all its Undo needs.
struct EndedEpisode {
  var end: EndSkip
  /// The episode as Up Next holds one.
  var item: QueueItem
  /// Where its ads are saved: with a stream, what its head scan writes, until it is filed.
  var store: AdsStore?
  var head: PodcastStreamHead?
  /// What the skip added to the show's tally and to the listening stats.
  var counted: Double
  var saved: Double
  /// The episode that started after it, with the place it had. Nil until it has started.
  var next: QueueItem?
  /// How many queued episodes that one was taken from behind (with no connection, those that are
  /// not on the phone stay before it).
  var passedOver = 0
}

@MainActor
extension PodcastAdSkipping {
  /// What the loaded episode ended with, when that was a skipped ad. Asked once, right before the
  /// next episode is loaded.
  func endedWithSkip() -> EndedEpisode? {
    guard let episodeId, let item = owner.current,
      let end = EndSkip(
        episodeId: episodeId, last: skipper.lastSkip, duration: owner.currentDuration, now: now)
    else { return nil }
    return EndedEpisode(
      end: end, item: item, store: store, head: streamHead, counted: lastNoted.takeCounted(),
      saved: StatsStore.shared.lastAdSkipSeconds)
  }

  /// The next episode has started: its player says what `before` ended with, with an Undo.
  /// `passedOver` queued episodes stayed before it in Up Next.
  func offerUndo(of before: EndedEpisode?, passedOver: Int) {
    guard var before, let next = owner.current else { return }
    before.next = next
    before.passedOver = passedOver
    ended = before
    let skip = before.end.skip
    PodcastSkipNotice.shared.ended(skip, show: before.item.showTitle)
    owner.sink?(
      "onEndAdSkipped",
      [
        "episodeId": next.id, "endedId": before.end.episodeId, "showTitle": before.item.showTitle,
        "start": skip.ad.start, "length": skip.end - skip.ad.start, "kind": skip.ad.kind.rawValue,
      ])
  }

  /// Undo of the ad the episode before ended with. Which ads it takes back and where it goes is
  /// the same as for any skip (`AdSkip.takenBack`, `carriedFrom`). False when it is too late,
  /// another episode was chosen meanwhile, or the episode can't be played any more.
  func undoEnd(within seconds: Double) -> Bool {
    guard let before = ended, before.end.counts(now: now, within: seconds),
      let left = before.next, owner.current?.id == left.id,
      let source = QueueSource.url(
        for: before.item, localFile: PodcastDownloader.shared.localFile(for: before.item.id))
    else { return false }
    let id = before.end.episodeId
    let skip = before.end.skip
    let place = skip.carriedFrom ?? skip.takenBack.first?.start ?? skip.ad.start
    takeBack(before)
    owner.lockScreen.say(nil)
    owner.sink?("onAdUndone", ["episodeId": id, "start": skip.ad.start])
    var advanced: [String: Any] = ["episodeId": id, "wentBackTo": place]
    // The episode that is left goes back to where it was in Up Next, unless it has ended by now.
    if !owner.currentEnded {
      advanced["leftId"] = left.id
      advanced["leftPosition"] = left.position
      owner.queue.add(left, at: .next)
      owner.queue.move(from: 0, to: before.passedOver)
    }
    owner.sink?("onPlaybackAdvanced", advanced)
    owner.queue.startedPlaying(id)
    owner.saveQueue()
    owner.emitQueue()
    var item = before.item
    item.position = place
    // The place is the listener's choice, so the ad that holds it is played (`startChosen`).
    owner.begin(PodcastPlayer.episode(item, at: source, startChosen: true))
    // The end is what the listener came back for: a show's outro skip leaves it alone.
    owner.showState.outroHandled = true
    return true
  }

  /// Saves that the ads were no ads, as `undo` does for the loaded episode.
  private func takeBack(_ before: EndedEpisode) {
    let id = before.end.episodeId
    let skip = before.end.skip
    let back = skip.takenBack
    let filed = Self.downloadedStore(id)
    for ad in back {
      if before.head?.markUndone(ad) != true || filed != nil {
        (filed ?? before.store)?.markUndone(
          detector: PodcastAdFinder.detectorName, adStart: ad.start)
      }
      PodcastAdFinder.shared.forgetUndone(
        id, start: ad.start, end: ad.end, heard: before.head?.memory.words ?? [],
        source: ad.source)
    }
    StatsStore.shared.undoAdSkip(seconds: before.saved)
    StatsStore.shared.countAd(.undone)
    // The log watches the last skip only: once the next episode has had one, this one was "kept".
    if skipper.lastSkip == nil { PodcastSkipLogger.shared.undone() }
    let ad = back.first ?? skip.ad
    let carriedFrom = skip.carriedFrom
    PodcastAdNotes.shared.record(
      .undone, episode: id, show: before.item.showId, start: carriedFrom ?? ad.start,
      end: back.last?.end ?? skip.end, kind: carriedFrom == nil ? ad.kind : nil,
      seconds: before.counted,
      by: carriedFrom != nil || ad.source == AdAsking.source ? nil : ad.source)
  }

  /// Undo on the player's note. A skip made while the ad of the episode before was still on offer
  /// has its note after that one, so its Undo counts for that much longer.
  func undoFromNote() -> Bool {
    let waited = skipper.lastSkip.map { ended?.end.wait(forSkipAt: $0.at) ?? 0 } ?? 0
    return undo(within: AdSkipper.undoSeconds + waited)
  }

  /// Undo with no note to read (the shortcut) takes back what the player's note is about: the ad
  /// the episode before ended with while that note is up, then the last skip of this one.
  func undoLatest(within seconds: Double) -> Bool {
    undoEnd(within: EndSkip.noteSeconds) || undo(within: seconds) || undoEnd(within: seconds)
  }
}
