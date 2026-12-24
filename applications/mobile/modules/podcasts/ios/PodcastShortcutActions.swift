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
import PodcastAds
import PodcastPlayback
import Readium

public enum PodcastShortcutActions {
  /// Whether the podcast is what the listener last played. While a book has the lock screen
  /// (it played after the podcast), Skip ad, Undo and Bookmark leave the paused podcast alone:
  /// a skip would move it and note a missed ad that nobody heard.
  @MainActor private static var podcastIsOn: Bool {
    PodcastPlayer.shared.lockScreen.owner.current == .podcast
  }

  /// The Skip ad button: leaves the ad being played, or goes ahead when none is known.
  @MainActor public static func skipAd() -> String {
    guard podcastIsOn, let result = PodcastPlayer.shared.adSkipping.skipAdNow() else {
      return ShortcutWords.skipAd(.nothing)
    }
    return ShortcutWords.skipAd(result.known ? .leftAd : .wentAhead)
  }

  /// Undo on the skip note: back to the start of the ad that was just skipped, also when that ad
  /// ended its episode and the next one plays now. It counts for a minute, because the shortcut is
  /// for the phone that has to be taken out first.
  @MainActor public static func undoAdSkip() -> String {
    ShortcutWords.undo(
      undone: podcastIsOn && PodcastPlayer.shared.adSkipping.undoLatest(within: SkipNotice.seconds))
  }

  /// The headphones' bookmark action: notes the place playing now in the file the app imports
  /// from (PodcastPlayer+Bookmarks.swift). The line says the place only when the bookmark is in
  /// the file afterwards, so a bookmark that could not be saved is not reported as saved.
  @MainActor public static func bookmark() -> String {
    let player = PodcastPlayer.shared
    guard podcastIsOn, let episode = player.current,
      PendingBookmarks.canBookmark(episodeId: episode.id)
    else {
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
  /// next pauses. Nothing happens when no episode is loaded. A book that is playing is what the
  /// listener hears, so the press pauses the book and starts no podcast over it.
  @MainActor public static func togglePlayPause() async -> String {
    let player = PodcastPlayer.shared
    let wasPlaying = player.current != nil && player.player.timeControlStatus != .paused
    if !wasPlaying, player.lockScreen.owner.current == .book {
      let book = AudiobookPlayerActor.shared
      if await book.lofiIsPlaying() {
        await book.lofiPauseForPodcast()
        return ShortcutWords.playPause(nowPlaying: false)
      }
    }
    guard player.current != nil else { return ShortcutWords.playPause(nowPlaying: nil) }
    player.togglePlayPause()
    // The line says what the player really does, not what was asked: an episode that cannot be
    // played (no signal, a failed item) stays paused. Play takes a moment to start, so the
    // player's status is given up to a second to settle on what was asked.
    let askedToPlay = !wasPlaying
    for _ in 0..<20 {
      let paused = player.player.timeControlStatus == .paused
      // Play has settled once the player plays or buffers (it is on its way); pause once it is
      // paused.
      if paused != askedToPlay { break }
      try? await Task.sleep(nanoseconds: 50_000_000)
    }
    return ShortcutWords.playPause(nowPlaying: player.player.timeControlStatus != .paused)
  }
}
