// LOFI-FORK: playing an episode while it downloads (see FORK.md).
//
// A play from the episode's own download can wait for a long time: a resume far into the episode
// asks for bytes the sequential download has not reached, and the request is answered only when it
// gets there. This is the rule for when the player gives up waiting and plays the plain address.
// A player that waits for the download's very next bytes (a slow start on mobile data) keeps
// waiting: the plain address would be just as slow, and it skips no ad.
// Plain values: the timer and the player are the app's (PodcastPlayer+Stream.swift).
import Foundation

public enum StreamWatchdog {
  /// Seconds after play started that the player may wait before the plain address plays instead.
  public static let seconds: Double = 8

  /// How far the clock must move, in seconds, to count as playing.
  public static let movedBy: Double = 0.5

  /// How many bytes past the download a request must wait, for the plain address to be worth it:
  /// about a minute of a usual episode, which the download takes a while to reach on a slow line.
  public static let aheadBytes: Int64 = 1 << 20

  /// Whether the clock moved since play started.
  public static func clockMoved(from start: Double, to now: Double) -> Bool {
    abs(now - start) >= movedBy
  }

  /// Whether the player waits for bytes well past the download: one of its waiting requests
  /// (`waitingAt`, the byte each has got to) is more than `aheadBytes` past the `available` bytes.
  public static func waitsBeyondDownload(waitingAt offsets: [Int64], available: Int64) -> Bool {
    offsets.contains { $0 - available > aheadBytes }
  }

  /// Whether to play the plain address now. The listener still wants to play, the episode plays
  /// from its download, the player waits for bytes with its clock where it was, those bytes are
  /// well past what the download has (`beyondDownload`), and the phone has a network. With no
  /// network at all the plain address would wait too, so the wait goes on, as for a download that
  /// waits for the network (`StreamResume.givesUpWaiting`).
  public static func shouldFallBack(
    wantsToPlay: Bool, usesDownload: Bool, waiting: Bool, clockMoved: Bool, beyondDownload: Bool,
    hasConnection: Bool
  ) -> Bool {
    wantsToPlay && usesDownload && waiting && !clockMoved && beyondDownload && hasConnection
  }
}
