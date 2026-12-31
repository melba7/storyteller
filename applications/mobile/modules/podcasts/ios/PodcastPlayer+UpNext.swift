// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Up Next in Swift. The queue (PodcastPlayback's UpNextQueue) is saved in Application Support
// after every change, so it survives a restart, and the player starts the next episode
// itself when one ends, with the screen locked and no JavaScript running.

import Foundation
import PodcastAds
import PodcastPlayback

enum UpNextFile {
  /// Next to the downloads' index, not inside any episode's folder.
  static var url: URL {
    FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("Podcasts", isDirectory: true)
      .appendingPathComponent("up-next.json")
  }
}

@MainActor
extension PodcastPlayer {
  // MARK: Starting the next one

  /// The loaded episode as a queue item, with where it is now, when it is playing.
  func playingItem() -> QueueItem? {
    guard var item = current, wantsToPlay || player.timeControlStatus == .playing else {
      return nil
    }
    item.position = place
    return item
  }

  /// Starts the first queued episode that can be played, from its saved place. With a connection,
  /// items with no file and no usable address are dropped. With none, the first one on the phone
  /// starts, the ones before it stay queued in their order, and JavaScript is told how many (for
  /// the note in the player). Returns whether one started. `offline` takes the offline rule even
  /// when the phone reports a connection (see `recoverOffline`).
  func startNextInQueue(offline: Bool = false) -> Bool {
    let downloader = PodcastDownloader.shared
    let before = queue.items.count
    let taken = queue.take(
      offline: offline || !PodcastNetwork.shared.hasConnection,
      hasFile: { downloader.localFile(for: $0.id) != nil },
      canPlay: {
        QueueSource.url(for: $0, localFile: downloader.localFile(for: $0.id)) != nil
      })
    // Written and sent last, so the next episode does not wait for it.
    defer {
      if queue.items.count != before {
        saveQueue()
        emitQueue()
      }
    }
    guard let next = taken.item,
      let source = QueueSource.url(for: next, localFile: downloader.localFile(for: next.id))
    else { return false }
    // An ad this episode ended with can still be taken back from the next one. An episode that
    // failed before any audio hands on what it was given.
    let ended = currentEnded ? adSkipping.endedWithSkip() : (offline ? adSkipping.ended : nil)
    // JavaScript follows along: it loads this episode's details for the mini player.
    var advanced: [String: Any] = ["episodeId": next.id]
    if taken.passedOver > 0 { advanced["passedOver"] = taken.passedOver }
    sink?("onPlaybackAdvanced", advanced)
    let recovered = queueStart.recovered
    begin(Self.episode(next, at: source))
    queueStart.queueStarted(fromAddress: !source.isFileURL, recovered: recovered)
    if !source.isFileURL { giveUpWithoutAByte(next.id) }
    adSkipping.offerUndo(of: ended, passedOver: taken.passedOver)
    return true
  }

  /// The queue started an episode from its address. When not one byte of it has come after a few
  /// seconds, though the phone says it is connected, it counts as failed: the first episode on the
  /// phone plays, while the app is still awake (see `recoverOffline`).
  private func giveUpWithoutAByte(_ id: String) {
    Task { [weak self] in
      try? await Task.sleep(nanoseconds: UInt64(QueueStartNote.patience * 1_000_000_000))
      guard let self, self.current?.id == id else { return }
      let hasBytes: Bool
      if let loader = self.streamDownload {
        hasBytes = await loader.waitingOffsets().available > 0
      } else {
        let item = self.player.currentItem
        hasBytes = item?.status == .readyToPlay || !(item?.loadedTimeRanges.isEmpty ?? true)
      }
      guard self.current?.id == id,
        self.queueStart.givesUp(
          wantsToPlay: self.wantsToPlay,
          waiting: self.player.timeControlStatus == .waitingToPlayAtSpecifiedRate,
          hasBytes: hasBytes)
      else { return }
      PodcastTimeline.mark(id, "no byte came, the next one on the phone")
      _ = self.recoverOffline()
    }
  }

  /// Called every half second: opens the next episode of Up Next while this one is nearly over, so
  /// it starts without waiting for its file to be read (PodcastOpenAssets).
  func openNextNearTheEnd() {
    guard !nextIsOpened, wantsToPlay, let next = queue.items.first,
      let end = showState.outroStart ?? currentDuration, end - position < PodcastOpenAssets.lead
    else { return }
    nextIsOpened = true
    PodcastOpenAssets.shared.open(next.id)
  }

  /// A queue item as the player loads it, from `source`, to play from its place at once.
  static func episode(_ item: QueueItem, at source: URL, startChosen: Bool = false) -> Episode {
    Episode(
      id: item.id, url: source, title: item.title, showTitle: item.showTitle,
      artworkUrl: item.artworkUrl, savedPosition: item.position, duration: item.duration,
      played: false, autoplay: true, type: item.type, showId: item.showId,
      chaptersUrl: item.chaptersUrl,
      // As the app asks when the listener plays an episode: always through its own download,
      // so it is saved whole and its ads can be skipped (PodcastPlayer+Stream.swift checks the
      // rest and scans the start for ads only where an ad is skipped for the show).
      playThroughDownload: true, language: item.language,
      notes: item.notes, showLink: item.showLink, queueURL: item.url, startChosen: startChosen)
  }

  /// An episode the queue started from a network address failed before any audio: the phone
  /// reports a connection that does not carry data (a tunnel, a Wi-Fi login page). It goes back
  /// to the top of Up Next with its place, and the first episode on the phone starts, with the
  /// failed one counted as passed over. Once for each ending. Returns whether one started; with
  /// nothing on the phone the failed one stays loaded (Play tries it again), is not left in Up
  /// Next too, and the failure shows as before.
  func recoverOffline() -> Bool {
    guard queueStart.failed(), var failed = current else { return false }
    failed.position = place
    queue.add(failed, at: .next)
    if startNextInQueue(offline: true) {
      saveQueue()
      emitQueue()
      return true
    }
    queue.remove(failed.id)
    return false
  }

  /// Whether any sort of ad is skipped for a show: the listener's switches, with the show's own
  /// choices for ads and plugs where it has them.
  func skipAds(forShow showId: String?) -> Bool {
    skipAds(forShow: showId, in: ShowSettingsFile.load(from: ShowSettingsStore.url))
  }

  /// The same, with the shows' settings already read: a caller that asks about many shows reads
  /// the file once.
  func skipAds(forShow showId: String?, in settings: [String: ShowPlaybackSettings]) -> Bool {
    let own = showId.flatMap { settings[$0] }
    return AdSkipDefaults.settings.overridden(skipAds: own?.skipAds, skipOwnPlugs: own?.skipPlugs)
      .skipsAnySort
  }

  // MARK: Changing the queue

  func upNextObjects() -> [[String: Any]] { queue.items.map(Self.object) }

  func addToUpNext(_ item: QueueItem, at place: QueuePlace) {
    queue.add(item, at: place, playingId: current?.id)
    added()
  }

  func moveInUpNext(from: Int, to: Int) {
    queue.move(from: from, to: to)
    changed()
  }

  func removeFromUpNext(_ id: String) {
    queue.remove(id)
    changed()
  }

  func clearUpNext() {
    queue.clear()
    changed()
  }

  /// Sets the saved place of queued episodes where they stand in the queue (an episode marked
  /// unplayed starts from 0:00 when Up Next reaches it). Episodes that are not queued are skipped.
  func setUpNextPlace(_ ids: [String], to position: Double) {
    var moved = false
    for id in ids {
      if queue.setPosition(position, for: id) { moved = true }
    }
    if moved { changed() }
  }

  private func changed() {
    hasUntoldAdds = false
    saveQueue()
    emitQueue()
  }

  /// An episode was added. A list comes one episode after the other ("Play All", a selection), and
  /// the whole queue was written and sent for each. So the first one goes out at once, and those
  /// that follow it closely go out together.
  private func added() {
    guard !gathersAdds else {
      hasUntoldAdds = true
      return
    }
    changed()
    gathersAdds = true
    Task { [weak self] in
      try? await Task.sleep(nanoseconds: 150_000_000)
      guard let self else { return }
      self.gathersAdds = false
      if self.hasUntoldAdds { self.added() }
    }
  }

  func saveQueue() {
    do {
      try queue.save(to: UpNextFile.url)
    } catch {
      NSLog("Podcasts: Up Next could not be saved: \(error)")
    }
  }

  /// Tells JavaScript the queue. Every change of the queue ends here, including an episode
  /// starting from the list or from the queue, so this is also where what is next is looked at
  /// for a download ahead (PodcastDownloadAhead.swift waits a few seconds first).
  func emitQueue() {
    for item in queue.items { PodcastCovers.shared.remember(item.artworkUrl, for: item.id) }
    sink?("onUpNextChange", ["items": upNextObjects()])
    PodcastDownloadAhead.shared.changed()
  }

  static func object(_ item: QueueItem) -> [String: Any] {
    var object: [String: Any] = [
      "id": item.id, "url": item.url, "type": item.type, "title": item.title,
      "showTitle": item.showTitle, "position": item.position,
    ]
    if let artwork = item.artworkUrl { object["artworkUrl"] = artwork }
    if let duration = item.duration { object["duration"] = duration }
    if let showId = item.showId { object["showId"] = showId }
    if let chapters = item.chaptersUrl { object["chaptersUrl"] = chapters }
    if let language = item.language { object["language"] = language }
    return object
  }
}
