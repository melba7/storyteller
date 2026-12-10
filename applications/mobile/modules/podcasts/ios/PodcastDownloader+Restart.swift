// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Stopping a download's task and beginning it again, for the cases where the task was made with
// rules that no longer hold: the session it sits in (an ahead download that the background
// session holds while the podcast plays in the background) and "Download only on Wi-Fi" (a task
// keeps the request it was made with, and so does resume data, so only a new task takes a changed
// switch). Also the other way round: an ahead download that is moving is stopped, with its resume
// data kept, while the playing episode saves itself, and goes on from there afterwards.
import Foundation
import PodcastDownloads

/// An ahead download that was stopped for the playing episode: what resumes it (nil when iOS gave
/// none), and whether its task was in the ordinary session, because resume data is used only in
/// the kind of session the task ran in.
struct ParkedDownload {
  var resumeData: Data?
  var wasOrdinary: Bool
}

extension PodcastDownloader {
  /// Notes that the episode is being set up (`starting`), when it has a task of its own and
  /// nothing else is setting it up. The caller takes it out of `starting` when it is done.
  private func claimTask(of episodeId: String) -> Bool {
    lock.withLock { active.contains(episodeId) && starting.insert(episodeId).inserted }
  }

  /// The session the episode's task is in: the ordinary one when it has a task there.
  private func sessionOfTask(_ episodeId: String) -> URLSession? {
    if ordinaryDownloads.contains(episodeId) { return ordinaryDownloads.existingSession }
    return lock.withLock { session }
  }

  /// Cancels the episode's task and begins a new one from the address, which takes the session
  /// and the switch as they are now. Only an episode with a task of its own: not one the player
  /// is feeding, not one that is not moving. The new task is made after the session has listed
  /// the old ones, so the cancel can never reach it (a cancel by name in `remove` could). The
  /// old task's report (-999) is ignored, as for any cancel the app asked for. Nothing starts
  /// twice: the episode is in `starting` until the new task exists.
  func restartTask(for episodeId: String) {
    guard let store, store.entry(for: episodeId)?.state.isActive == true,
      !isPlayThrough(episodeId)
    else { return }
    guard claimTask(of: episodeId) else { return }
    guard let target = sessionOfTask(episodeId) else {
      lock.withLock { _ = starting.remove(episodeId) }
      return
    }
    target.getAllTasks { [self] tasks in
      defer { lock.withLock { _ = starting.remove(episodeId) } }
      for task in tasks where task.taskDescription == episodeId { task.cancel() }
      // A retry may have made a newer task after the session took its list. Late reports of
      // the old tasks are ignored once the new one is launched (`isReplaced`).
      let newest = lock.withLock { launched[episodeId] }
      newest?.cancel()
      // Removed, finished or failed while the session was answering: nothing to begin.
      guard let entry = store.entry(for: episodeId), entry.state.isActive else { return }
      begin(entry)
    }
  }

  /// "Download only on Wi-Fi" was switched from `was` to what it is now: the downloads under way
  /// whose rule changed start again, so the switch reaches a transfer that is already moving and
  /// releases one that waits for Wi-Fi (`NetworkPolicy.restartsForWifiOnly`). They start again
  /// from the beginning, because resume data keeps the old request.
  func wifiOnlyChanged(from was: Bool) {
    let now = DownloadSettings.wifiOnly
    guard let store, was != now else { return }
    for entry in store.entries()
    where NetworkPolicy.restartsForWifiOnly(entry, was: was, now: now) {
      // A parked download has no task; its resume data keeps the old request too.
      lock.withLock { parked[entry.episodeId]?.resumeData = nil }
      restartTask(for: entry.episodeId)
    }
  }

  /// With the app in the background and the podcast playing, moves the ahead downloads that the
  /// background session holds without a byte to the ordinary session
  /// (`DownloadAhead.movesToOrdinarySession`). They would block the chain for as long as iOS holds
  /// them, and the audio keeps the app running for the ordinary session.
  func moveHeldAheadToOrdinary() {
    let background = ordinaryDownloads.appIsInBackground
    let playing = ordinaryDownloads.audioWantsToPlay
    guard let store, background, playing else { return }
    for entry in store.entries()
    where DownloadAhead.movesToOrdinarySession(
      entry, appInBackground: background, audioPlaying: playing,
      inOrdinarySession: ordinaryDownloads.contains(entry.episodeId))
    {
      restartTask(for: entry.episodeId)
    }
  }

  // MARK: Parking for the playing episode

  /// The episodes whose ahead download is stopped for the playing episode.
  var parkedEpisodes: Set<String> { lock.withLock { Set(parked.keys) } }

  /// The playing episode has started to save itself (its own download, `registerPlayThrough`):
  /// the ahead downloads of other episodes that are queued or moving are stopped, so it has the
  /// whole line (`DownloadAhead.parks`). Each entry stays queued, and the look that follows the
  /// end of the play-through starts it again (`resumeParked`).
  func parkAheadDownloads(except playingId: String) {
    guard let store else { return }
    for entry in store.entries() where DownloadAhead.parks(entry, playingId: playingId) {
      parkTask(for: entry.episodeId)
    }
  }

  /// Cancels the episode's task, keeping its resume data. Only an episode with a task of its own
  /// that nothing else is setting up (`starting`). A look follows when it is done, because the
  /// play-through may have ended meanwhile.
  private func parkTask(for episodeId: String) {
    guard let store else { return }
    guard claimTask(of: episodeId) else { return }
    guard let target = sessionOfTask(episodeId) else {
      lock.withLock { _ = starting.remove(episodeId) }
      return
    }
    target.getAllTasks { [self] tasks in
      // The task launched last in this run (a retry may have made it after the session took its
      // list), else the one the session lists, from an earlier run of the app.
      let newest = lock.withLock { launched[episodeId] }
      let listed = tasks.first { $0.taskDescription == episodeId }
      let found = (newest ?? listed) as? URLSessionDownloadTask
      let wasOrdinary = ordinaryDownloads.contains(episodeId)
      guard let found else {
        lock.withLock { _ = starting.remove(episodeId) }
        return
      }
      found.cancel(byProducingResumeData: { [self] data in
        // Removed, finished or failed while it was being stopped: nothing to keep.
        guard var entry = store.entry(for: episodeId), entry.state.isActive else {
          lock.withLock { _ = starting.remove(episodeId) }
          return
        }
        let parkedNow = lock.withLock { () -> Bool in
          starting.remove(episodeId)
          // A dropped connection was retried with a newer task meanwhile: that one runs on, and
          // parking the entry now would leave it running unseen beside a resume later.
          guard launched[episodeId].map({ $0 === found }) ?? true else { return false }
          active.remove(episodeId)
          parked[episodeId] = ParkedDownload(resumeData: data, wasOrdinary: wasOrdinary)
          return true
        }
        guard parkedNow else { return }
        ordinaryDownloads.note(episodeId, running: false)
        entry.state = .queued
        entry.updatedAt = Date()
        try? store.put(entry)
        emit(entry)
        announceEnd()
      })
    }
  }

  /// Starts a parked download again, from where it stopped when it can: resume data is used only
  /// in the kind of session it ran in, else the download begins from the address. False when the
  /// episode was not parked.
  func resumeParked(_ episodeId: String) -> Bool {
    guard let held = lock.withLock({ parked.removeValue(forKey: episodeId) }) else { return false }
    guard let entry = store?.entry(for: episodeId), entry.state.isActive else { return true }
    if let data = held.resumeData, let target = sessionForNewTask(entry),
      target.ordinary == held.wasOrdinary
    {
      launch(
        target.session.downloadTask(withResumeData: data), for: episodeId,
        ordinary: target.ordinary)
    } else {
      begin(entry)
    }
    return true
  }
}
