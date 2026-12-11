// LOFI-FORK: the podcast player's rules (see FORK.md). Plain values, no AVFoundation.
import Foundation

/// What the four App Shortcuts (Skip ad, Undo ad skip, Bookmark this spot, Play or pause) say
/// when they finish. Siri speaks the line and the Shortcuts app shows it. The shortcuts
/// themselves live in the app (they need AppIntents); this holds only the words, so they are
/// tested here.
public enum ShortcutWords {
  /// What Skip ad did.
  public enum SkipOutcome: Sendable, Equatable {
    /// An ad the phone knew was left.
    case leftAd
    /// No ad was known there, so the player went ahead by the plain skip.
    case wentAhead
    /// Nothing is loaded.
    case nothing
  }

  public static func skipAd(_ outcome: SkipOutcome) -> String {
    switch outcome {
    case .leftAd: "Skipped the ad"
    case .wentAhead: "Skipped ahead"
    case .nothing: "Nothing to skip"
    }
  }

  public static func undo(undone: Bool) -> String {
    undone ? "Back in the ad" : "Nothing to undo"
  }

  /// `seconds` is the place that was bookmarked, or nil when nothing could be bookmarked.
  public static func bookmark(at seconds: Double?) -> String {
    guard let seconds else { return "Nothing to bookmark" }
    return "Bookmarked at \(clock(seconds))"
  }

  /// `nowPlaying` is what the player does after the press, or nil when no episode is loaded.
  public static func playPause(nowPlaying: Bool?) -> String {
    guard let nowPlaying else { return "Nothing is playing" }
    return nowPlaying ? "Playing" : "Paused"
  }

  /// "12:34", or "1:02:05" from one hour on. A place that is not a number or is negative is 0.
  static func clock(_ seconds: Double) -> String {
    let whole = seconds.isFinite ? Int(min(max(0, seconds), 360_000)) : 0
    let (hours, minutes, rest) = (whole / 3600, whole % 3600 / 60, whole % 60)
    let two = { (value: Int) in value < 10 ? "0\(value)" : "\(value)" }
    return hours > 0 ? "\(hours):\(two(minutes)):\(two(rest))" : "\(minutes):\(two(rest))"
  }
}
