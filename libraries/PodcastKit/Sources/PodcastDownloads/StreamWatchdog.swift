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

  /// When a start is looked at, in seconds. The last look ends the wait; the ones before it only
  /// when it `isHopeless`.
  public static let looks: [Double] = [2, 4, seconds]

  /// How much faster than so far an early look takes the line to be. The first second goes into
  /// making the connection, and a play that leaves its download too early skips no ads.
  public static let faith: Double = 3

  /// Whether the download will be short of the byte the player waits for when the wait is over,
  /// also at `faith` times the speed of the `arrived` bytes that came in `elapsed` seconds.
  public static func isHopeless(
    waitingAt offsets: [Int64], available: Int64, arrived: Int64, elapsed: Double
  ) -> Bool {
    guard let furthest = offsets.max(), elapsed > 0 else { return false }
    let canCome = Double(max(0, arrived)) / elapsed * faith * (seconds - elapsed)
    return Double(furthest - available) > canCome
  }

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
