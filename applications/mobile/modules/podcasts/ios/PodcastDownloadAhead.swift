// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Downloads the next episodes of Up Next ahead of time, on the way out: the episode that plays is
// saved whole first (its own download, PodcastStreamDownload), then the next two of Up Next, one
// at a time, each started the moment the one before it ends. The rules (which episodes, in what
// order, what to take back) are PodcastDownloads' DownloadAhead. The download is the same one a
// new episode gets, but it follows "Download only on Wi-Fi" (so it also runs on mobile data when
// that is off) and waits in Low Data Mode; it gives way to the play-through when the episode is
// started before it is done, and is deleted after it was played like any other. It does not
// depend on "Skip ads" and has no switch of its own. Off Wi-Fi, an episode whose copy the Mac
// already lists is left to that copy for 3 minutes first, so it is not fetched twice. The 3
// minutes begin when it is that episode's turn, with nothing else moving, and nothing starts
// until the Mac's files have been read, because until then it is not known which copies are listed.

import Foundation
import PodcastAds
import PodcastDownloads
import PodcastPlayback

@MainActor
final class PodcastDownloadAhead {
  static let shared = PodcastDownloadAhead()

  /// Up Next must stay as it is this long before it is looked at. A drag or a few quick taps
  /// cause one look, and an episode that has just started has been loaded by then.
  private static let settleSeconds = 3.0
  /// Only after this long is the finished file of an episode that left Up Next taken back. The line
  /// "Removed from Up Next · Undo" is gone by then, also where VoiceOver reads it out
  /// (apple-look/toastStore.ts), so an episode that comes back still has its file.
  private static let undoSeconds = 16.0
  /// Until when, by the phone's uptime, Undo can still bring an episode back. Every look keeps a
  /// finished file until then, whoever asks for it: a download that ended, or the app coming to
  /// the front.
  private var undoStandsUntil: TimeInterval = 0

  private var pending: Task<Void, Never>?
  /// Every episode started ahead since the app was opened. One in it is not started again until
  /// the app is opened anew, so a file the listener deleted, or one taken back and then queued
  /// again, is not fetched over and over (50 to 100 MB each time).
  private var started = Set<String>()
  /// Set when an ahead download failed for lack of room, and kept until the app is opened anew:
  /// with a full phone, nothing more is fetched ahead.
  private var phoneFull = false
  /// The episodes the Mac is preparing a copy of, as the app last told (automaticRun.ts). Not
  /// fetched ahead; the app tells again each time it looks, so a wait that is over is dropped.
  private var held = Set<String>()
  /// "Take your Mac's copies on mobile data", as the app last told (automaticRun.ts). On until
  /// told.
  private var copiesOnMobileData = true
  /// When each episode was first seen waiting for the Mac's copy in this run of the app.
  private var copyWaits = DownloadAhead.CopyWaits()
  /// The look that is due when the first of those waits ends.
  private var copyTimer: Task<Void, Never>?

  private init() {}

  /// Up Next changed, an episode started or ended (the player changes Up Next then too), the
  /// network came back or the Wi-Fi switch changed (PodcastNetwork, PodcastsModule), where an
  /// episode queued with no network waits to be fetched.
  func changed() {
    undoStandsUntil = ProcessInfo.processInfo.systemUptime + PodcastDownloadAhead.undoSeconds
    pending?.cancel()
    pending = Task { [weak self] in
      let (settle, undo) = (PodcastDownloadAhead.settleSeconds, PodcastDownloadAhead.undoSeconds)
      try? await Task.sleep(nanoseconds: UInt64(settle * 1_000_000_000))
      guard !Task.isCancelled else { return }
      self?.look()
      try? await Task.sleep(nanoseconds: UInt64((undo - settle) * 1_000_000_000))
      guard !Task.isCancelled else { return }
      self?.look()
    }
  }

  /// An episode starts to play or load: it is the listener's from here on, so its download (if it
  /// was fetched ahead) is no longer marked and is never dropped for leaving Up Next, and no
  /// longer automatic, so a restart of it follows "Download only on Wi-Fi" like a download the
  /// listener asked for. The player calls this the moment it has made the episode's item, because
  /// the look below waits a few seconds, and an episode paused and put aside, or the app closed,
  /// within them would lose its file. It is called after the item is made, not before, because
  /// the player cancels an automatic download that is still moving to play through its own, and
  /// that rule goes by the automatic mark.
  func handOver(_ episodeId: String) {
    do {
      // The list hears of it at once, so the app's own rules (shouldDownloadOnPlay) read the
      // download as the listener's.
      if let entry = try PodcastDownloader.shared.store?.clearAhead(
        episodeId: episodeId, andAutomatic: true)
      {
        PodcastDownloader.shared.emit(entry)
      }
    } catch {
      NSLog("Podcasts: an ahead download could not be handed over to the listener: \(error)")
    }
  }

  /// The listener cancelled or deleted this episode's download: while the app runs it is not
  /// fetched ahead again (it keeps its place among the next two), as for a file deleted after it
  /// was fetched ahead.
  func declined(_ episodeId: String) { started.insert(episodeId) }

  /// A download ended: filed, failed, or the player's own fetch of its episode is over (filed,
  /// failed, stopped or given up), and so was a Mac copy installed. The next episode in Up Next
  /// starts now, with no wait for Up Next to settle, because a background wake of the app may be
  /// suspended before that wait is over. It only looks; a look that starts nothing calls nothing.
  func downloadEnded() { look() }

  /// Asks the rule what to do now and does it. JavaScript asks for this when the app comes to the
  /// front and in the background refresh (automaticRun.ts), at once because the refresh may end,
  /// and the app be suspended, before the few seconds of `changed()` are up. While Undo can still
  /// bring an episode back (`undoStands`), its finished file stays. A download that is still moving
  /// ends at once, because it may cost mobile data, and may begin again if its episode comes back.
  func look(held newHeld: Set<String>? = nil, copiesOnMobileData newValue: Bool? = nil) {
    let undoStands = ProcessInfo.processInfo.systemUptime < undoStandsUntil
    if let newHeld { held = newHeld }
    if let newValue { copiesOnMobileData = newValue }
    let player = PodcastPlayer.shared
    let downloader = PodcastDownloader.shared
    guard let store = downloader.store else { return }
    // With the app in the background and the podcast playing, what the background session still
    // holds without a byte is moved to the ordinary session, or it would block the chain.
    downloader.moveHeldAheadToOrdinary()
    let queued = player.queue.items
    let network = PodcastNetwork.shared
    let entries = store.entries()
    if DownloadAhead.phoneIsFull(in: entries) { phoneFull = true }
    let playingId = player.current?.id
    let mayFetch = network.mayFetchAhead
    let upNext = queued.map { DownloadAhead.Item(id: $0.id, url: $0.url) }
    // The episode that plays comes first: nothing else is fetched while it is still being saved.
    // A play-through entry the downloader is not feeding was left by a run that was stopped.
    var playingBusy = false
    if let id = playingId {
      let entry = store.entry(for: id)
      let stale = (entry?.playThrough ?? false) && !downloader.isPlayThrough(id)
      playingBusy = downloader.isPlayThrough(id) || ((entry?.state.isActive ?? false) && !stale)
    }
    let onWiFi = network.onWiFi
    let wifiOnly = DownloadSettings.wifiOnly
    // Ahead downloads that were stopped while the playing episode saved itself, to go on from
    // where they stopped once it is saved (they move nothing and hold nothing up meanwhile).
    let parked = downloader.parkedEpisodes
    let blocked = DownloadAhead.chainIsBlocked(
      upNext: upNext, playingId: playingId, entries: entries, playingBusy: playingBusy,
      phoneFull: phoneFull, onWiFi: onWiFi, wifiOnly: wifiOnly, parked: parked)
    let copies = macCopies(
      upNext, playingId: playingId, entries: entries, mayFetch: mayFetch, onWiFi: onWiFi,
      blocked: blocked)
    let plan = DownloadAhead.plan(
      upNext: upNext, playingId: playingId, entries: entries, started: started,
      mayFetch: mayFetch, playingBusy: playingBusy, phoneFull: phoneFull, held: held,
      waiting: copies.waiting, copiesRead: copies.read, onWiFi: onWiFi, wifiOnly: wifiOnly,
      parked: parked)

    for id in plan.adopt { handOver(id) }
    for id in plan.drop {
      if store.entry(for: id)?.state.isActive ?? false {
        started.remove(id)
      } else if undoStands {
        continue
      }
      do { try downloader.remove(episodeId: id) } catch {
        NSLog("Podcasts: an ahead download could not be removed: \(error)")
      }
    }
    for id in plan.start {
      guard let item = queued.first(where: { $0.id == id }) else { continue }
      // Noted before the try, so an episode that cannot be fetched is not asked for again.
      started.insert(id)
      // The language is noted before the download can finish, as when the app asks for one.
      PodcastTranscriber.shared.noteLanguage(item.language, for: id)
      PodcastChapterSource.fetchAhead(item.chaptersUrl)
      // A parked download goes on from where it stopped, not as a new one.
      if downloader.resumeParked(id) { continue }
      do {
        try downloader.download(
          episodeId: id, url: item.url, type: item.type, automatic: true, ahead: true)
      } catch {
        NSLog("Podcasts: an episode could not be downloaded ahead: \(error)")
      }
    }
  }

  /// The episodes the phone leaves to the Mac's copy for now, and whether the Mac's files are read.
  /// Off Wi-Fi, with "Take your Mac's copies on mobile data" on, one of the first places of Up Next
  /// that has no download and whose copy the Mac already lists waits up to 3 minutes, counted from
  /// the first look at it while nothing blocks the chain (`blocked`), then it is fetched as it is.
  /// Until the files are read nothing is known of the copies: the read is started here (on a
  /// background thread, also when iOS woke the app for a download), `read` is false so nothing
  /// starts, and a look follows when the read is over, with a short timer as a second chance for a
  /// read that was busy. Elsewhere (on Wi-Fi, mobile data not allowed) no copy is waited for, so
  /// nothing waits for the files. A look is also due when the first of the waits ends.
  private func macCopies(
    _ upNext: [DownloadAhead.Item], playingId: String?, entries: [DownloadEntry], mayFetch: Bool,
    onWiFi: Bool, blocked: Bool
  ) -> (waiting: Set<String>, read: Bool) {
    var waiting = Set<String>()
    var read = true
    var due: Date?
    if mayFetch, !onWiFi, copiesOnMobileData {
      let teaching = PodcastTeaching.shared
      // The copy is asked for in memory only, never by reading the Mac's files here.
      if teaching.isRead {
        let candidates = DownloadAhead.copyCandidates(
          upNext: upNext, playingId: playingId, entries: entries,
          listed: { teaching.aheadEntryIfReady(episode: $0)?.copy != nil })
        let answer = copyWaits.look(candidates: candidates, now: Date(), blocked: blocked)
        waiting = answer.waiting
        due = answer.endsAt
      } else {
        read = false
        teaching.readInBackground {
          Task { @MainActor in PodcastDownloadAhead.shared.look() }
        }
        due = Date().addingTimeInterval(1)
      }
    }
    copyTimer?.cancel()
    copyTimer = nil
    if let due {
      // A little after it, so the look finds the wait over.
      let seconds = max(0, due.timeIntervalSinceNow) + 0.5
      copyTimer = Task { [weak self] in
        try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
        guard !Task.isCancelled else { return }
        self?.look()
      }
    }
    return (waiting, read)
  }
}
