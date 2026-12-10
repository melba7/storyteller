// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The second download session, for the chain of downloads ahead while the screen is locked.
//
// Why a second session. Apple's documentation of URLSessionConfiguration.isDiscretionary says
// that for transfers started while the app is in the background, the system always starts them at
// its discretion and ignores the property. An app that audio keeps alive is still in the
// background, so every step of the chain that begins with the screen locked (the next episode
// starts the moment the one before it ends) could be held by iOS until the phone is on Wi-Fi and
// power. That would defeat the point: the listener presses Play as they leave home and locks the
// phone. So a download ahead that begins while the app is in the background with the podcast
// playing goes to an ordinary session, which has no such rule and which the playing audio keeps
// running. It waits for the network instead of failing, and takes the same rules as the
// background one for mobile data and Low Data Mode (PodcastDownloader.begin). A download that
// begins with the app in front, or in the background with nothing playing, keeps the background
// session, so it carries on with the app closed.
//
// An ordinary session's tasks die with the process. After a kill the relaunch rule decides:
// a download that was moving is marked failed ("Stopped, tap to try again") and one that was only
// queued starts again (DownloadRules, Relaunch.action), so the background session's list of tasks
// is the right one for `start()` and `settle()` to take stock of.
import Foundation
import PodcastDownloads
import UIKit

/// The ordinary session, whether the app is in the background, and the background task that
/// keeps the app running while an ordinary download is moving. Safe from any thread.
final class OrdinaryDownloads: @unchecked Sendable {
  private let lock = NSLock()
  private var inBackground = false
  private var playing = false
  private var watching = false
  private var session: URLSession?
  /// Episodes that have a task in the ordinary session.
  private var episodes = Set<String>()
  private var holding = UIBackgroundTaskIdentifier.invalid

  /// Whether the app is in the background now. A launch by iOS to deliver a background session's
  /// events is a background launch, so it counts too.
  var appIsInBackground: Bool { lock.withLock { inBackground } }

  /// Whether the podcast player wants to play (PodcastPlayer's `wantsToPlay`), which is what keeps
  /// the app running in the background.
  var audioWantsToPlay: Bool { lock.withLock { playing } }

  func set(audioWantsToPlay now: Bool) { lock.withLock { playing = now } }

  /// The ordinary session, once it has been made.
  var existingSession: URLSession? { lock.withLock { session } }

  /// Whether the episode has a task in the ordinary session.
  func contains(_ episodeId: String) -> Bool { lock.withLock { episodes.contains(episodeId) } }

  /// The ordinary session, made on first use. Its delegate and queue are the downloader's, so
  /// both sessions report to the same code, one call at a time.
  func session(delegate: URLSessionDelegate, queue: OperationQueue) -> URLSession {
    lock.withLock {
      if let session { return session }
      let config = URLSessionConfiguration.default
      config.waitsForConnectivity = true
      let made = URLSession(configuration: config, delegate: delegate, delegateQueue: queue)
      session = made
      return made
    }
  }

  /// Deletes the partial files that ordinary download tasks of an earlier run left in the app's
  /// temporary folder (50 to 100 MB each), on a background queue. The ordinary session's tasks
  /// write there and remove the file only when they end inside the process, so a kill leaves it.
  /// Called once per launch, before this run has made an ordinary task, so every one is an orphan.
  static func removeOrphanedTempFiles() {
    DispatchQueue.global(qos: .utility).async {
      let fm = FileManager.default
      let folder = fm.temporaryDirectory
      guard let names = try? fm.contentsOfDirectory(atPath: folder.path) else { return }
      for name in names where DownloadFile.isOrphanedDownloadTemp(name: name) {
        try? fm.removeItem(at: folder.appendingPathComponent(name))
      }
    }
  }

  /// Starts noting whether the app is in the background. Once; safe to call again. It may be
  /// called from any thread: where the app is now is read on the main thread, which is the one
  /// that may ask.
  func watchTheApp() {
    let first = lock.withLock { () -> Bool in
      defer { watching = true }
      return !watching
    }
    guard first else { return }
    let center = NotificationCenter.default
    let changes: [(Notification.Name, Bool)] = [
      (UIApplication.didEnterBackgroundNotification, true),
      (UIApplication.willEnterForegroundNotification, false),
      (UIApplication.didBecomeActiveNotification, false),
    ]
    for (name, background) in changes {
      center.addObserver(forName: name, object: nil, queue: nil) { [weak self] _ in
        self?.set(inBackground: background)
      }
    }
    // Where the app is already (a launch for a download's events starts in the background).
    DispatchQueue.main.async { [weak self] in
      self?.set(inBackground: UIApplication.shared.applicationState == .background)
    }
  }

  private func set(inBackground now: Bool) { lock.withLock { inBackground = now } }

  /// Notes that the episode has a task in the ordinary session (`running`) or no longer does. The
  /// app is kept running, like the player's own download does (PodcastStreamDownload), while at
  /// least one such task runs, so a pause of the audio does not suspend the app at once.
  func note(_ episodeId: String, running: Bool) {
    let changed = lock.withLock { () -> Bool in
      running ? episodes.insert(episodeId).inserted : episodes.remove(episodeId) != nil
    }
    if changed { syncBackgroundTask() }
  }

  /// Makes the background task match: one is begun when the first ordinary download starts and
  /// ended when the last one ends. It is done on the main thread, one change at a time, from what
  /// is true by then.
  private func syncBackgroundTask() {
    DispatchQueue.main.async { [self] in
      let (wanted, held) = lock.withLock { (!episodes.isEmpty, holding) }
      if wanted, held == .invalid {
        let id = UIApplication.shared.beginBackgroundTask(withName: "PodcastDownloadAhead") {
          [weak self] in
          self?.expired()
        }
        lock.withLock { holding = id }
      } else if !wanted, held != .invalid {
        lock.withLock { holding = .invalid }
        UIApplication.shared.endBackgroundTask(held)
      }
    }
  }

  /// iOS is about to take the time back: the task is ended before the handler returns, as it must
  /// be (iOS calls the handler on the main thread).
  private func expired() {
    let id = lock.withLock { () -> UIBackgroundTaskIdentifier in
      defer { holding = .invalid }
      return holding
    }
    guard id != .invalid else { return }
    MainActor.assumeIsolated { UIApplication.shared.endBackgroundTask(id) }
  }
}
