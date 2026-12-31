// LOFI-FORK: the podcast player's Up Next recovery rule (see FORK.md). Plain values only.
import Foundation

/// What the player remembers about how the episode now loaded was started, so that an episode
/// the queue started from a network address that never plays (a tunnel with a dead bar, a
/// Wi-Fi login page) does not leave the listener with a stopped player while a downloaded
/// episode waits in Up Next.
public struct QueueStartNote: Equatable, Sendable {
  /// The queue started the loaded episode from a network address (not from a file on the phone).
  public private(set) var fromAddress = false
  /// The loaded episode has played some audio.
  public private(set) var hasPlayed = false
  /// The recovery was used since the last episode that played or the listener's last start.
  public private(set) var recovered = false

  public init() {}

  /// Whether to put the failed episode back and start the first one on the phone: only for one
  /// the queue started from an address, that has played nothing, and only once for each ending.
  public static func shouldRecover(
    fromAddress: Bool, hasPlayed: Bool, alreadyRecovered: Bool
  ) -> Bool {
    fromAddress && !hasPlayed && !alreadyRecovered
  }

  /// Seconds that an episode the queue started from an address may stay without a byte. A
  /// request with no answer ends after a minute, and iOS puts a silent app with a locked screen
  /// to sleep after half of that, so the listener would have no sound until the phone is opened.
  public static let patience: Double = 10

  /// Whether to give up on a start that is still silent after `patience` seconds, as if it had
  /// failed: the queue started it from an address, and not one byte of it has come.
  public func givesUp(wantsToPlay: Bool, waiting: Bool, hasBytes: Bool) -> Bool {
    wantsToPlay && waiting && !hasBytes
      && Self.shouldRecover(
        fromAddress: fromAddress, hasPlayed: hasPlayed, alreadyRecovered: recovered)
  }

  /// The listener started something (or reloaded a failed episode): nothing is remembered.
  public mutating func listenerStarted() { self = QueueStartNote() }

  /// The queue started an episode. `recovered` is what was true before it started, because the
  /// recovery's own start must not clear it.
  public mutating func queueStarted(fromAddress: Bool, recovered: Bool) {
    self.fromAddress = fromAddress
    self.hasPlayed = false
    self.recovered = recovered
  }

  /// Audio played: the episode is good, and the next ending may recover once more.
  public mutating func playedAudio() {
    hasPlayed = true
    recovered = false
  }

  /// The loaded episode failed. Returns whether to recover now, and counts it when so.
  public mutating func failed() -> Bool {
    let recover = Self.shouldRecover(
      fromAddress: fromAddress, hasPlayed: hasPlayed, alreadyRecovered: recovered)
    if recover { recovered = true }
    return recover
  }
}
