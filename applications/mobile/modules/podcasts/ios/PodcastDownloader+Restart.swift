// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Stopping a download's task and beginning it again, for the cases where the task was made with
// rules that no longer hold: the session it sits in (an ahead download that the background
// session holds while the podcast plays in the background) and "Download only on Wi-Fi" (a task
// keeps the request it was made with, and so does resume data, so only a new task takes a changed
// switch).
import Foundation
import PodcastDownloads

extension PodcastDownloader {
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
    let counted = lock.withLock { active.contains(episodeId) && starting.insert(episodeId).inserted }
    guard counted else { return }
    let target =
      ordinaryDownloads.contains(episodeId)
      ? ordinaryDownloads.existingSession : lock.withLock { session }
    guard let target else {
      lock.withLock { _ = starting.remove(episodeId) }
      return
    }
    target.getAllTasks { [self] tasks in
      defer { lock.withLock { _ = starting.remove(episodeId) } }
      for task in tasks where task.taskDescription == episodeId { task.cancel() }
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
}
