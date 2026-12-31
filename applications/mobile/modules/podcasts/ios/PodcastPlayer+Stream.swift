// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Which source an episode plays from: its downloaded file, its own download as it arrives
// (PodcastStreamDownload: every feed episode, so it is saved whole and ads can be found in the
// exact file that is heard), or its address.
import AVFoundation
import Foundation
import PodcastAds
import PodcastDownloads

extension PodcastPlayer {
  /// The item for an episode that is about to play. The download of the episode that played
  /// before is dropped first, if it was not whole.
  func makeItem(for episode: Episode) -> AVPlayerItem {
    streamDownload?.stop()
    streamDownload = nil
    playsPlainAddress = false
    if let file = PodcastDownloader.shared.localFile(for: episode.id) {
      // Opened with its exact times, which the stream that is still being fetched (below) cannot
      // have: that would wait for the whole file.
      return AVPlayerItem(asset: PodcastOpenAssets.shared.take(file))
    }
    let entry = PodcastDownloader.shared.store?.entry(for: episode.id)
    // A new episode's automatic download that is waiting or still running gives way to a
    // download of the listener's own, so this play skips ads. It is cancelled below, only when
    // playing through is allowed. A download the listener asked for plays as the plain stream.
    let waiting = entry.map(StreamThroughDownload.givesWay) ?? false
    // A play-through entry nobody is feeding is left over from a run that was stopped; the new
    // loader replaces it.
    let stale = (entry?.playThrough ?? false) && !PodcastDownloader.shared.isPlayThrough(episode.id)
    let hasDownload = (entry?.state.isActive ?? false) && !waiting && !stale
    guard
      StreamThroughDownload.shouldUse(
        asked: episode.playThroughDownload, episodeId: episode.id, hasDownload: hasDownload,
        wifiOnly: DownloadSettings.wifiOnly, onWiFi: PodcastNetwork.shared.onWiFi),
      // The first minutes are scanned for ads only when some sort of ad is skipped for the show
      // (its own choices for ads and plugs, else the listener's), so no speech model runs for
      // nothing. The start hold asks the same question of the same settings.
      let loader = PodcastStreamDownload(
        episodeId: episode.id, url: episode.url, type: episode.type,
        scansHead: skipAds(forShow: episode.showId))
    else {
      playsPlainAddress = true
      return AVPlayerItem(url: episode.url)
    }
    if waiting { try? PodcastDownloader.shared.cancel(episodeId: episode.id) }
    // The language is noted before the download can finish, as when a download is asked for.
    PodcastTranscriber.shared.noteLanguage(episode.language, for: episode.id)
    loader.onFallback = { [weak self, weak loader] reason in
      Task { @MainActor in
        guard let self, let loader else { return }
        self.fallBackToStream(from: loader, reason: reason)
      }
    }
    loader.head.setLanguage(episode.language)
    // The feed's length of the episode, when it gives one: the small model reads how far into
    // the episode a line is.
    loader.head.setEpisodeDuration(episode.duration)
    loader.head.setSponsors(
      AdHeadRules.sponsors(
        inNotes: episode.notes ?? "", showLink: episode.showLink.flatMap(URL.init(string:))))
    streamDownload = loader
    loader.start()
    return AVPlayerItem(asset: loader.makeAsset())
  }

  /// Play started (`startPlaying`): the play diary notes how the episode stands, a stream or a
  /// download with its ads finished or not (PlayDiary), once for each episode that is played.
  /// Only a start in the first minute counts, which is the kind the stream replay models: a
  /// resume later in the episode, often after the app was closed, would always look ready. The
  /// listener's own imported files (ids start with "file-") have no ads to find and do not count.
  func notePlayStart() {
    guard let id = current?.id, !id.hasPrefix("file-") else { return }
    guard (seekPending ? seekTarget : position) < 60 else { return }
    PodcastTimeline.playStarted(
      id, isStream: streamDownload != nil || playsPlainAddress, duration: currentDuration)
  }

  /// The loaded item failed. When its own download broke off with part of the file on the phone
  /// (the way out of the house changes the network, and a server that gives no proof of the same
  /// file cannot be asked for the rest; or the phone is full), the player has come to the end of
  /// what had arrived, and the rest plays from the plain address. Once for each load, because it
  /// has no download after that. Returns whether it did: without a connection the address would
  /// fail too.
  func carriesOnFromAddress() -> Bool {
    guard wantsToPlay, PodcastNetwork.shared.hasConnection, let loader = streamDownload,
      let reason = loader.brokeOff()
    else { return false }
    // The failed item's clock reads 0: the last good place counts.
    recovery.itemFailed()
    PodcastTimeline.mark(loader.episodeId, "download broke off, plain address")
    fallBackToStream(from: loader, reason: reason)
    return true
  }

  /// Playing from the download does not work (the server refused it or sends no length, the
  /// listener removed it, it broke off, or play waits for bytes far past the download): the same
  /// place plays from the episode's plain address instead.
  func fallBackToStream(from loader: PodcastStreamDownload, reason: StreamFallback) {
    guard streamDownload === loader else { return }
    cancelStreamWatchdog()
    // The plain address plays now, with no ads to wait for.
    cancelStartHold()
    // A seek to the saved place may not have happened yet, on an item that never became ready or
    // one that is ready and waits for bytes: the plain address must start where the seek went.
    let ready = player.currentItem?.status == .readyToPlay
    let place =
      recovery.reloadPlace
      ?? (seekPending ? seekTarget : (ready ? position : max(position, itemStart)))
    // The old item is let go first, so its requests failing in stop() never reach the player.
    removeItemObservers()
    forgetPendingSeek()
    loader.stop()
    streamDownload = nil
    playsPlainAddress = true
    if reason.fetchesTheFile, let type = current?.type {
      // The ad finder still needs the file, and stop() dropped the part that had arrived: an
      // ordinary download fetches it (any length), and the next play uses it instead of waiting
      // again. stop() forgot the show's language, so it is noted again for the transcriber.
      PodcastTranscriber.shared.noteLanguage(current?.language, for: loader.episodeId)
      try? PodcastDownloader.shared.download(
        episodeId: loader.episodeId, url: loader.originalURL.absoluteString, type: type,
        automatic: false)
    }
    let item = AVPlayerItem(url: loader.originalURL)
    item.audioTimePitchAlgorithm = .timeDomain
    player.replaceCurrentItem(with: item)
    watch(item)
    recovery.loaded(startingAt: place)
    if place > 0 { movePlayhead(to: place) }
    if wantsToPlay { player.play() }
    sound.refresh()
    publish()
  }

  // MARK: A play that waits too long

  /// Play was asked for while the episode plays from its own download: after a few seconds, a
  /// player that still waits with its clock where it was, for bytes well past what the download
  /// has, falls back to the plain address (see StreamWatchdog). A resume far into the episode is a
  /// request for bytes the download has not reached, and it is answered only when it gets there;
  /// on a slow line the first looks see already that it won't in time. A slow start waits for the
  /// download's next bytes and keeps waiting. One check for each start of play, and for each seek
  /// made while the listener wants to play (a far seek waits the same way).
  func startStreamWatchdog() {
    cancelStreamWatchdog()
    guard let loader = streamDownload, let id = current?.id else { return }
    let clockAtStart = position
    streamWatchdog = Task { [weak self] in
      let atStart = await loader.waitingOffsets().available
      var elapsed = 0.0
      for look in StreamWatchdog.looks {
        try? await Task.sleep(nanoseconds: UInt64((look - elapsed) * 1_000_000_000))
        elapsed = look
        guard !Task.isCancelled, let self else { return }
        // The episode may have changed or the download may have been given up in the meantime.
        guard self.streamDownload === loader, self.current?.id == id else { return }
        let waits = await loader.waitingOffsets()
        guard !Task.isCancelled,
          StreamWatchdog.shouldFallBack(
            wantsToPlay: self.wantsToPlay, usesDownload: true,
            waiting: self.player.timeControlStatus == .waitingToPlayAtSpecifiedRate,
            clockMoved: StreamWatchdog.clockMoved(from: clockAtStart, to: self.position),
            beyondDownload: StreamWatchdog.waitsBeyondDownload(
              waitingAt: waits.offsets, available: waits.available),
            hasConnection: PodcastNetwork.shared.hasConnection),
          look >= StreamWatchdog.seconds
            || StreamWatchdog.isHopeless(
              waitingAt: waits.offsets, available: waits.available,
              arrived: waits.available - atStart, elapsed: elapsed)
        else { continue }
        PodcastTimeline.mark(id, "stream stalled, plain address")
        // Falling back cancels this check, which has done its work.
        return self.fallBackToStream(from: loader, reason: .stalled)
      }
    }
  }

  func cancelStreamWatchdog() {
    streamWatchdog?.cancel()
    streamWatchdog = nil
  }
}
