// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// When the app leaves the screen with ads still to find, it asks iOS for a background
// processing task (`<bundle id>.podcastAds`). iOS picks the time and wakes the app. A turn runs
// on the charger, or with at least 30% battery and Low Power Mode off (PodcastPower); iOS also
// limits how much of the model an app in the background may use. When it says the time is up,
// the piece being asked about is finished, then the task asks for another turn. Nothing is
// saved for a half-done episode, so the next turn starts that episode over.

import BackgroundTasks
import Foundation
import PodcastAds
import UIKit

extension PodcastAdFinder {
  /// Listed in Info.plist's BGTaskSchedulerPermittedIdentifiers by fork.config.ts.
  static var identifier: String {
    (Bundle.main.bundleIdentifier ?? "storyteller-lofi") + ".podcastAds"
  }

  /// Registers the task while the app launches, as iOS requires.
  static func registerBackgroundTask() {
    BGTaskScheduler.shared.register(forTaskWithIdentifier: identifier, using: nil) { task in
      PodcastAdFinder.shared.runInBackground(task)
    }
  }

  /// Where the downloads are taken stock of: one at a time, away from the main thread.
  static let scanQueue = DispatchQueue(label: "storyteller.podcasts.ad-finder-scan", qos: .utility)

  /// Takes stock of the downloads and listens for the app coming to the front and leaving.
  /// Called while the app launches (also when iOS launches it in the background).
  func start() {
    let first = lock.withLock { () -> Bool in
      defer { started = true }
      return !started
    }
    guard first else { return }
    let center = NotificationCenter.default
    center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: nil) {
      [weak self] _ in
      self?.lock.withLock { self?.appActive = true }
      self?.forgetFailures()
      // Reading every download's files is kept off the main thread, so the app opens smoothly.
      Self.scanQueue.async { self?.scan() }
    }
    center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: nil) {
      [weak self] _ in
      self?.lock.withLock { self?.appActive = false }
      if self?.hasWork == true { self?.askForBackgroundTime(force: true) }
    }
    center.addObserver(
      forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: nil
    ) { _ in PodcastTeaching.shared.easeMemory() }
    DispatchQueue.main.async { [weak self] in
      PodcastPower.startWatching()
      let active = UIApplication.shared.applicationState == .active
      self?.lock.withLock { self?.appActive = active }
      // Reading every download's files is kept off the main thread, so the app opens smoothly.
      Self.scanQueue.async { self?.scan() }
    }
  }

  /// Asks iOS for a turn. A new request replaces an earlier one; asking more
  /// than once a minute is skipped unless `force`.
  func askForBackgroundTime(force: Bool = false) {
    let skip = lock.withLock { () -> Bool in
      if !force, let last = lastAsked, Date().timeIntervalSince(last) < 60 { return true }
      lastAsked = Date()
      return false
    }
    guard !skip else { return }
    let request = BGProcessingTaskRequest(identifier: Self.identifier)
    request.requiresNetworkConnectivity = false
    request.requiresExternalPower = BackgroundPower.requiresExternalPower
    do {
      try BGTaskScheduler.shared.submit(request)
    } catch {
      NSLog("Podcasts: could not ask for background time to find ads: \(error)")
    }
  }

  /// iOS gave a turn. Finds ads until the work is done or iOS says the time is up.
  func runInBackground(_ task: BGTask) {
    lock.withLock { inBackgroundTask = true }
    let end = BackgroundTaskEnd()
    task.expirationHandler = { [weak self, weak task] in
      guard let self else { return }
      self.lock.withLock { self.inBackgroundTask = false }
      // A new finder may be running in this task: its stop flag is raised and its marks on disk
      // are ended before iOS takes the time back, so a kill is not counted as a crash.
      PodcastFinderGuard.shared.expireAll()
      // The worker may keep going while a podcast plays, so the turn is given back here.
      end.once {
        if self.hasWork { self.askForBackgroundTime(force: true) }
        task?.setTaskCompleted(success: false)
      }
    }
    Task { [self] in
      // Too little battery: give the turn back and ask again later.
      guard await PodcastPower.mayRunInBackground() else {
        lock.withLock { inBackgroundTask = false }
        if hasWork { askForBackgroundTime() }
        return end.once { task.setTaskCompleted(success: false) }
      }
      scan()
      let running = lock.withLock { worker }
      await running?.value
      // The look for the Mac's marks in the episodes that are done is quick: it ends with the turn.
      await lock.withLock({ aheadWorker })?.value
      lock.withLock { inBackgroundTask = false }
      end.once {
        let left = hasWork
        if left { askForBackgroundTime(force: true) }
        task.setTaskCompleted(success: !left)
      }
    }
  }
}
