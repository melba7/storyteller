// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// What the four App Shortcuts do (Skip ad, Undo ad skip, Bookmark this spot, Play or pause).
// The shortcuts themselves are App Intents, which only work when they are compiled into the app
// target, so they live in ios-app/PodcastShortcuts.swift and call these. Each call runs the
// same Swift path as the player's own button and gives back the line to say (the words are
// ShortcutWords in PodcastPlayback). They run in the app's process, in the background, with no
// JavaScript involved, so they work on the lock screen.

import AVFoundation
import Foundation
import PodcastPlayback

public enum PodcastShortcutActions {
  /// The Skip ad button: leaves the ad being played, or goes ahead when none is known.
  @MainActor public static func skipAd() -> String {
    guard let result = PodcastPlayer.shared.adSkipping.skipAdNow() else {
      return ShortcutWords.skipAd(.nothing)
    }
    return ShortcutWords.skipAd(result.known ? .leftAd : .wentAhead)
  }

  /// Undo on the skip note: back to the start of the ad that was just skipped.
  @MainActor public static func undoAdSkip() -> String {
    ShortcutWords.undo(undone: PodcastPlayer.shared.adSkipping.undo())
  }

  /// The headphones' bookmark action: notes the place playing now in the file the app imports
  /// from (PodcastPlayer+Bookmarks.swift). The line says the place only when the bookmark is in
  /// the file afterwards, so a bookmark that could not be saved is not reported as saved.
  @MainActor public static func bookmark() -> String {
    let player = PodcastPlayer.shared
    guard let episode = player.current, PendingBookmarks.canBookmark(episodeId: episode.id) else {
      return ShortcutWords.bookmark(at: nil)
    }
    let place = player.place
    player.bookmarkFromHeadphones()
    let saved = PendingBookmarks.load(from: PendingBookmarksStore.url).contains {
      $0.episodeId == episode.id && abs($0.positionSeconds - place) < PendingBookmarks.sameSpot
    }
    return ShortcutWords.bookmark(at: saved ? place : nil)
  }

  /// The play and pause button of the lock screen (the remote command): one press plays, the
  /// next pauses. Nothing happens when no episode is loaded.
  @MainActor public static func togglePlayPause() -> String {
    let player = PodcastPlayer.shared
    guard player.current != nil else { return ShortcutWords.playPause(nowPlaying: nil) }
    let wasPlaying = player.player.timeControlStatus != .paused
    player.togglePlayPause()
    return ShortcutWords.playPause(nowPlaying: !wasPlaying)
  }
}
