// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A show's own playback settings (PodcastPlayback's ShowRules), which have to work with the
// screen locked and no JavaScript running. The app writes `Podcasts/show-settings.json`, a
// map from show id to settings, whenever a setting changes and in full at startup; the
// player reads it when an episode begins. It applies the show's speed and skips the intro
// then, and ends the episode early at the outro as if it had played to its end, so Up Next
// goes on.

import Foundation
import PodcastPlayback

enum ShowSettingsStore {
  static var url: URL {
    FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("Podcasts", isDirectory: true)
      .appendingPathComponent("show-settings.json")
  }

  /// Saves the whole map the app sends (a JSON object keyed by show id). False when the text
  /// is not that.
  static func write(json: String) -> Bool {
    guard let settings = ShowSettingsFile.decode(json) else { return false }
    do {
      try ShowSettingsFile.save(settings, to: url)
      return true
    } catch {
      NSLog("Podcasts: the show settings could not be saved: \(error)")
      return false
    }
  }
}

/// What the loaded episode's show asks for.
struct ShowPlaybackState {
  var settings = ShowPlaybackSettings()
  /// The speed the listener chose in the player; a show's own speed does not replace it. It is
  /// kept on the phone, so it is still theirs after iOS has ended the app.
  var listenerSpeed = ShowPlaybackState.savedSpeed

  static let speedKey = "podcastListenerSpeed"

  static var savedSpeed: Speed {
    let saved = UserDefaults.standard.double(forKey: speedKey)
    return saved > 0 ? Speed.clamped(saved) : Speed.normal
  }
  /// Where the outro begins for the loaded episode, if it has one.
  var outroStart: Double?
  var outroHandled = false
  /// The listener moved to a place inside the outro, so it is played.
  var outroChosen = false
}

@MainActor
extension PodcastPlayer {
  /// Reads the show's settings and applies its speed. Called as an episode is loaded.
  func applyShowSettings(forShow showId: String?) {
    let settings = showId.flatMap { ShowSettingsFile.load(from: ShowSettingsStore.url)[$0] }
      ?? ShowPlaybackSettings()
    showState.settings = settings
    showState.outroHandled = false
    showState.outroChosen = false
    speed = ShowRules.speed(show: settings.speed, player: showState.listenerSpeed)
    // The player still holds the last episode here, so its length would be the wrong one. The
    // outro is worked out once the new item has loaded (endAtOutroIfReached).
    showState.outroStart = nil
  }

  /// The listener changed the speed in the player. That is their speed from now on, unless
  /// this show keeps its own: then the app saves it with the show's settings. "Only This Show"
  /// can be switched while the episode plays, so the settings are read as they are now.
  func noteListenerSpeed() {
    let own = (current?.showId).flatMap {
      ShowSettingsFile.load(from: ShowSettingsStore.url)[$0]?.speed
    }
    guard own == nil else { return }
    showState.listenerSpeed = speed
    UserDefaults.standard.set(speed.value, forKey: ShowPlaybackState.speedKey)
  }

  /// Works out where the outro begins, once the loaded item's own length is known. The feed's
  /// length is only a guess and is not used for it.
  private func refreshOutro() {
    var loaded: Double?
    if let seconds = player.currentItem?.duration.seconds, seconds.isFinite, seconds > 0 {
      loaded = seconds
    }
    showState.outroStart = ShowRules.outroStart(
      duration: loaded, outro: showState.settings.outroSeconds,
      intro: showState.settings.introSeconds)
  }

  /// The listener moved the playhead to `target`: inside the outro, they want to hear the credits.
  func outroSeeked(to target: Double) {
    guard showState.settings.outroSeconds > 0 else { return }
    if showState.outroStart == nil { refreshOutro() }
    showState.outroChosen = ShowRules.isInOutro(target, outroStart: showState.outroStart)
  }

  /// Called every half second: ends the episode when playing reaches the outro.
  func endAtOutroIfReached() {
    guard !showState.outroHandled, showState.settings.outroSeconds > 0, wantsToPlay else { return }
    if showState.outroStart == nil { refreshOutro() }
    guard
      ShowRules.shouldEnd(
        position: position, outroStart: showState.outroStart, chosen: showState.outroChosen)
    else { return }
    showState.outroHandled = true
    if let duration = currentDuration { noteSaved(.skipping, audioSeconds: duration - position) }
    player.pause()
    ended()
  }
}
