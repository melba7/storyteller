// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The four App Shortcuts for the podcast player: Skip ad, Undo ad skip, Bookmark this spot and
// Play or pause. They show in the Shortcuts app and Spotlight, can sit on the Action button, and
// run in the background without opening the app, so they work on the lock screen.
//
// This file is NOT part of the Podcasts pod (it is outside the podspec's `ios` folder). App
// Intents are found only when they are compiled into the app target, so the Expo config plugin
// plugin/withPodcastShortcuts.ts copies this file into the generated Xcode project at prebuild.
// The work is done by PodcastShortcutActions in the pod; each intent only says its line.

internal import AppIntents
internal import Podcasts

struct SkipAdIntent: AppIntent {
  static let title: LocalizedStringResource = "Skip ad"
  static let description = IntentDescription("Leaves the ad that is playing in the podcast.")
  static let openAppWhenRun = false

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    .result(dialog: IntentDialog(LocalizedStringResource(stringLiteral: PodcastShortcutActions.skipAd())))
  }
}

struct UndoAdSkipIntent: AppIntent {
  static let title: LocalizedStringResource = "Undo ad skip"
  static let description = IntentDescription("Goes back into the ad that was just skipped.")
  static let openAppWhenRun = false

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    .result(dialog: IntentDialog(LocalizedStringResource(stringLiteral: PodcastShortcutActions.undoAdSkip())))
  }
}

struct BookmarkSpotIntent: AppIntent {
  static let title: LocalizedStringResource = "Bookmark this spot"
  static let description = IntentDescription("Bookmarks the place playing now in the podcast.")
  static let openAppWhenRun = false

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    .result(dialog: IntentDialog(LocalizedStringResource(stringLiteral: PodcastShortcutActions.bookmark())))
  }
}

// An audio playback intent, so the system lets it start sound from the locked screen and keeps
// the app running for it. AudioStartingIntent, not its iOS 17 name AudioPlaybackIntent, because
// the app still runs on iOS 16.4 (deprecated from iOS 17, it still works there).
struct PlayPauseIntent: AudioStartingIntent {
  static let title: LocalizedStringResource = "Play or pause"
  static let description = IntentDescription(
    "Plays the podcast, or pauses it when it is playing. A book that is playing is paused.")
  static let openAppWhenRun = false

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let line = await PodcastShortcutActions.togglePlayPause()
    return .result(dialog: IntentDialog(LocalizedStringResource(stringLiteral: line)))
  }
}

struct PodcastShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: SkipAdIntent(),
      phrases: ["Skip the ad in \(.applicationName)", "Skip ad in \(.applicationName)"],
      shortTitle: "Skip ad", systemImageName: "forward.end.fill")
    AppShortcut(
      intent: UndoAdSkipIntent(),
      phrases: ["Undo the ad skip in \(.applicationName)", "Undo ad skip in \(.applicationName)"],
      shortTitle: "Undo ad skip", systemImageName: "arrow.uturn.backward")
    AppShortcut(
      intent: BookmarkSpotIntent(),
      phrases: ["Bookmark this spot in \(.applicationName)", "Bookmark in \(.applicationName)"],
      shortTitle: "Bookmark this spot", systemImageName: "bookmark.fill")
    AppShortcut(
      intent: PlayPauseIntent(),
      phrases: ["Play or pause \(.applicationName)", "Pause \(.applicationName)"],
      shortTitle: "Play or pause", systemImageName: "playpause.fill")
  }
}
