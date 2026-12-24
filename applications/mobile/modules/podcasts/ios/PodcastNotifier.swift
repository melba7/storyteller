// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Local notifications for new episodes, through UNUserNotificationCenter. JavaScript decides
// what to say (newEpisodeNotice.ts); this only asks for permission and posts. expo-notifications
// is not part of the app, and a local notification needs no push entitlement. The quiet notice
// about a skipped ad goes through here too (PodcastSkipNotice.swift says when).

import Foundation
import PodcastAds
import UserNotifications

final class PodcastNotifier: NSObject, UNUserNotificationCenterDelegate {
  static let shared = PodcastNotifier()

  /// Every notification of ours has an id that starts with this.
  static let idPrefix = "podcasts.new-episodes."

  /// The notices about a skipped ad. There is one of each at a time: the next takes its place.
  enum SkipNote: String, CaseIterable {
    /// The last skip in the episode that plays.
    case skipped = "podcasts.ad-skipped"
    /// The ad the episode before ended with.
    case ended = "podcasts.end-ad-skipped"
  }
  private static let undoAction = "podcasts.undo-skip"

  private var center: UNUserNotificationCenter { UNUserNotificationCenter.current() }

  /// For the calls that wait until iOS answers. When iOS was busy, right after it had started, the
  /// answer took minutes: on the main thread the app stood on its start picture all that time.
  private static let waiting = DispatchQueue(label: "podcasts.notifier")

  /// Lets our notifications show as a banner also while the app is open, and gives the notice
  /// about a skipped ad its Undo button. Called while the app launches, also when iOS starts it
  /// in the background. Another delegate is left alone.
  func install() {
    if center.delegate == nil { center.delegate = self }
    Self.waiting.async {
      let undo = UNNotificationAction(identifier: Self.undoAction, title: SkipNotice.undo)
      UNUserNotificationCenter.current().setNotificationCategories(
        Set(
          SkipNote.allCases.map {
            UNNotificationCategory(identifier: $0.rawValue, actions: [undo], intentIdentifiers: [])
          }))
    }
    // Those left from before the app was closed: their skips can't be taken back any more.
    SkipNote.allCases.forEach(removeSkip)
  }

  /// "granted", "denied" or "undetermined" (not asked yet).
  func permission() async -> String {
    switch await center.notificationSettings().authorizationStatus {
    case .authorized, .provisional, .ephemeral: return "granted"
    case .denied: return "denied"
    default: return "undetermined"
    }
  }

  /// Asks the listener once (iOS shows its own question) and returns whether it is allowed.
  func requestPermission() async -> Bool {
    do {
      return try await center.requestAuthorization(options: [.alert, .sound])
    } catch {
      NSLog("Podcasts: notification permission failed: \(error)")
      return false
    }
  }

  /// Shows a notification now. A later one with the same id replaces it. Nothing happens when
  /// the listener has not allowed notifications.
  func post(id: String, title: String, body: String) async throws {
    guard await permission() == "granted" else { return }
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    try await center.add(
      UNNotificationRequest(identifier: Self.idPrefix + id, content: content, trigger: nil))
  }

  // MARK: A skipped ad

  /// Puts the notice in the lock screen's list. It lights no screen and makes no sound.
  func postSkip(_ note: SkipNote, title: String) async {
    guard await permission() == "granted" else { return }
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = SkipNotice.hint
    content.categoryIdentifier = note.rawValue
    content.interruptionLevel = .passive
    // The removal of an earlier one may still wait. It must not take this one.
    await withCheckedContinuation { done in Self.waiting.async { done.resume() } }
    try? await center.add(
      UNNotificationRequest(identifier: note.rawValue, content: content, trigger: nil))
  }

  func removeSkip(_ note: SkipNote) {
    Self.waiting.async {
      let center = UNUserNotificationCenter.current()
      center.removePendingNotificationRequests(withIdentifiers: [note.rawValue])
      center.removeDeliveredNotifications(withIdentifiers: [note.rawValue])
    }
  }

  // MARK: What iOS asks and tells

  func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification
  ) async -> UNNotificationPresentationOptions {
    notification.request.identifier.hasPrefix(Self.idPrefix) ? [.banner, .list, .sound] : []
  }

  /// Undo on the notice, also on the locked phone. The other notifications only open the app. The
  /// answer is given on the main thread, because UIKit stops the app when it comes on another.
  func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    let undo = response.actionIdentifier == Self.undoAction
    let note = SkipNote(rawValue: response.notification.request.identifier)
    Task { @MainActor in
      if undo, let note { PodcastSkipNotice.shared.undoTapped(note) }
      completionHandler()
    }
  }
}
