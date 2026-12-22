// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Watches for a shake of the phone while a sleep timer counts down, for the podcast player
// (PodcastPlayer+Sleep.swift) and for the book (lofi/sleepShake.ts), so a hand in the dark needs
// no button. iOS lets an app that plays audio read the accelerometer with the phone locked, and
// asks the listener nothing for it. It is read only as long as a shake would do something.

import AudioToolbox
import CoreMotion
import PodcastPlayback
import UIKit

@MainActor
final class ShakeWatcher {
  /// Whose sleep timer it is.
  enum Timer { case podcast, book }

  static let shared = ShakeWatcher()
  /// How long a shake still counts once a countdown has ended. iOS stops an app about 30 seconds
  /// after its audio.
  private static let secondsAfterTheEnd: UInt64 = 25

  private let motion = CMMotionManager()
  private let queue: OperationQueue = {
    let queue = OperationQueue()
    queue.maxConcurrentOperationCount = 1
    return queue
  }()
  /// What a shake does for each timer that counts down, or ended a moment ago.
  private var onShake: [Timer: @MainActor () -> Void] = [:]
  /// Ends the watch for the timers that ended a moment ago.
  private var ending: [Timer: Task<Void, Never>] = [:]
  private var backgroundTask = UIBackgroundTaskIdentifier.invalid

  /// The timer counts down: from now on a shake calls `onShake`.
  func watch(_ timer: Timer, onShake: @escaping @MainActor () -> Void) {
    self.onShake[timer] = onShake
    ending.removeValue(forKey: timer)?.cancel()
    update()
  }

  /// The countdown has ended and the audio has stopped with it. For a little while a shake still
  /// counts, and the app is kept awake for it.
  func countdownEnded(_ timer: Timer) {
    guard onShake[timer] != nil, ending[timer] == nil else { return }
    ending[timer] = Task { [weak self] in
      try? await Task.sleep(nanoseconds: Self.secondsAfterTheEnd * 1_000_000_000)
      if !Task.isCancelled { self?.stop(timer) }
    }
    update()
  }

  /// A countdown that ended is over for good: something plays again, or iOS wants the app to stop.
  func forgetEnded() {
    for timer in Array(ending.keys) { stop(timer) }
  }

  func stop(_ timer: Timer) {
    onShake[timer] = nil
    ending.removeValue(forKey: timer)?.cancel()
    update()
  }

  private func shaken() {
    guard !onShake.isEmpty else { return }
    // The phone answers with a short buzz, so nobody has to look whether it worked.
    AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
    for tell in Array(onShake.values) { tell() }
  }

  /// Reads the accelerometer and holds the app awake exactly as long as they are needed.
  private func update() {
    if onShake.isEmpty {
      motion.stopAccelerometerUpdates()
    } else if motion.isAccelerometerAvailable, !motion.isAccelerometerActive {
      motion.accelerometerUpdateInterval = 1 / ShakeDetector.rate
      let readings = Readings()
      motion.startAccelerometerUpdates(to: queue) { reading, _ in
        guard let reading, readings.isShake(reading) else { return }
        Task { @MainActor in ShakeWatcher.shared.shaken() }
      }
    }
    if ending.isEmpty {
      endBackgroundTask()
    } else if backgroundTask == .invalid {
      backgroundTask = UIApplication.shared.beginBackgroundTask(withName: "SleepTimerShake") {
        MainActor.assumeIsolated { ShakeWatcher.shared.forgetEnded() }
      }
    }
  }

  private func endBackgroundTask() {
    guard backgroundTask != .invalid else { return }
    UIApplication.shared.endBackgroundTask(backgroundTask)
    backgroundTask = .invalid
  }
}

/// The detector with the readings so far. Only the watcher's own queue touches it, one reading at a
/// time.
private final class Readings: @unchecked Sendable {
  private var detector = ShakeDetector()

  func isShake(_ reading: CMAccelerometerData) -> Bool {
    let now = reading.acceleration
    return detector.add(x: now.x, y: now.y, z: now.z, at: reading.timestamp)
  }
}
