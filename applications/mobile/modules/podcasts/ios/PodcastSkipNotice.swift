// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// What the locked phone says when an ad was skipped: for ten seconds the second line of the lock
// screen's card, and for a minute a quiet notification with an Undo button. It is no Live
// Activity, because iOS lets no app that plays audio in the background change one. While the app
// is on the screen the player's own note says it (SkippedAdNote.tsx). The words and times are
// SkipNotice in PodcastAds.

import Foundation
import PodcastAds
import UIKit

@MainActor
final class PodcastSkipNotice {
  static let shared = PodcastSkipNotice()

  private nonisolated static let onKey = "podcasts.ads.lockScreenNotice"

  /// The listener's switch for the notification, on until it is turned off. There is none anyway
  /// while notifications are not allowed.
  nonisolated static var isOn: Bool {
    get { UserDefaults.standard.object(forKey: onKey) as? Bool ?? true }
    set { UserDefaults.standard.set(newValue, forKey: onKey) }
  }

  /// Which notice is up, counted from 1. Nil when none is.
  private var current: Int?
  private var count = 0

  private init() {
    // The open app shows its own note.
    NotificationCenter.default.addObserver(
      forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
    ) { _ in
      Task { @MainActor in PodcastSkipNotice.shared.clear() }
    }
  }

  func skipped(_ skip: AdSkip) {
    let title = SkipNotice.title(kind: skip.ad.kind, seconds: skip.end - skip.ad.start)
    PodcastPlayer.shared.lockScreen.say(title, for: SkipNotice.lineSeconds)
    guard Self.isOn, UIApplication.shared.applicationState != .active else { return }
    count += 1
    let mine = count
    current = mine
    Task {
      await PodcastNotifier.shared.postSkip(title: title)
      // Taken away while it was on its way.
      if current == nil { PodcastNotifier.shared.removeSkip() }
      try? await Task.sleep(nanoseconds: UInt64(SkipNotice.seconds * 1_000_000_000))
      if current == mine { clear() }
    }
  }

  /// The skip was undone, or another episode or the book plays.
  func clear() {
    guard current != nil else { return }
    current = nil
    PodcastNotifier.shared.removeSkip()
  }

  /// Undo counts for as long as the notice is there: iOS may have kept it longer than a minute,
  /// while the app slept with the podcast paused.
  func undoTapped() {
    _ = PodcastPlayer.shared.adSkipping.undo(within: .infinity)
    clear()
  }
}
