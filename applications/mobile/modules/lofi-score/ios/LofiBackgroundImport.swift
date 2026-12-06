// LOFI-FORK: finishing a sounds folder import after the app has closed (see FORK.md).
//
// When the app leaves the screen with a copy unfinished, it asks iOS for a background
// processing task. iOS picks the time (often overnight on the charger) and wakes the app,
// which carries on copying from where it stopped. iCloud keeps downloading the files on
// its own in the meantime: the import asked for all of them at the start.

import BackgroundTasks
import ExpoModulesCore
import LofiScoreHost
import UIKit

enum LofiBackgroundImport {
  /// Listed in Info.plist's BGTaskSchedulerPermittedIdentifiers by fork.config.ts.
  static var identifier: String {
    (Bundle.main.bundleIdentifier ?? "storyteller-lofi") + ".soundsImport"
  }

  /// Asks iOS for background time to finish the copy. Replaces an earlier request.
  static func schedule() {
    let request = BGProcessingTaskRequest(identifier: identifier)
    request.requiresNetworkConnectivity = true
    request.requiresExternalPower = false
    do {
      try BGTaskScheduler.shared.submit(request)
    } catch {
      NSLog("LofiScore: could not ask for background time to finish the import: \(error)")
    }
  }

  /// Completes the task exactly once, by whichever of the sync or the expiration handler gets
  /// there first. iOS ends the app if a task is never completed. The task is held here, under a
  /// lock, so neither closure captures it, and it is let go once completed.
  private final class Completion: @unchecked Sendable {
    private let lock = NSLock()
    private var task: BGTask?

    init(_ task: BGTask) { self.task = task }

    /// Completes the task, the first time only. A copy that is not finished asks for another turn.
    func complete(success: Bool) {
      lock.lock()
      let task = self.task
      self.task = nil
      lock.unlock()
      guard let task else { return }
      if !success { LofiBackgroundImport.schedule() }
      task.setTaskCompleted(success: success)
    }
  }

  static func run(_ task: BGTask) {
    let host = LofiScoreRuntime.shared.host
    let completion = Completion(task)
    task.expirationHandler = {
      // A copy can wait on iCloud for longer than iOS allows, so the task is completed
      // here rather than after the sync returns. The copy saves its place and stops after
      // the current file, and the next turn carries on from there.
      host.stopSync()
      completion.complete(success: false)
    }
    Task {
      completion.complete(success: await host.finishSyncInBackground())
    }
  }
}

/// Registers the background task while the app launches, as iOS requires.
public final class LofiScoreAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    BGTaskScheduler.shared.register(forTaskWithIdentifier: LofiBackgroundImport.identifier, using: nil) { task in
      LofiBackgroundImport.run(task)
    }
    return true
  }
}
