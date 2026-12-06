// LOFI-FORK: playing an episode while it downloads (see FORK.md).
//
// A play from the episode's own download can wait for a long time: a resume far into the episode
// asks for bytes the sequential download has not reached, and the request is answered only when it
// gets there. This is the rule for when the player gives up waiting and plays the plain address.
// Plain values: the timer and the player are the app's (PodcastPlayer+Stream.swift).
import Foundation

public enum StreamWatchdog {
  /// Seconds after play started that the player may wait before the plain address plays instead.
  public static let seconds: Double = 8

  /// How far the clock must move, in seconds, to count as playing.
  public static let movedBy: Double = 0.5

  /// Whether the clock moved since play started.
  public static func clockMoved(from start: Double, to now: Double) -> Bool {
    abs(now - start) >= movedBy
  }

  /// Whether to play the plain address now. The listener still wants to play, the episode plays
  /// from its download, the player waits for bytes with its clock where it was, and the phone has
  /// a network. With no network at all the plain address would wait too, so the wait goes on, as
  /// for a download that waits for the network (`StreamResume.givesUpWaiting`).
  public static func shouldFallBack(
    wantsToPlay: Bool, usesDownload: Bool, waiting: Bool, clockMoved: Bool, hasConnection: Bool
  ) -> Bool {
    wantsToPlay && usesDownload && waiting && !clockMoved && hasConnection
  }
}
