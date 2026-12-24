// LOFI-FORK: an ad skipped at the end of an episode, and its Undo in the next one (see FORK.md).
// Plain values only.
import Foundation

/// The skip an episode ended with, while the next episode of Up Next plays. Skipping an ad at the
/// very end takes the listener straight into the next episode, so the note and its Undo follow
/// them there: for ten seconds in the app, for a minute on the locked phone (`SkipNotice`).
public struct EndSkip: Equatable, Sendable {
  /// How long the app shows the note over the next episode.
  public static let noteSeconds = 10.0
  /// A skip to the very end may take this long to end the episode: a stream has to fetch its last
  /// seconds first.
  static let slowEnd = 30.0

  /// The episode that ended.
  public let episodeId: String
  public let skip: AdSkip
  /// When the next episode started, on the clock the skip was made with.
  public let startedAt: Double

  /// `last` is the ended episode's last skip and when it was made. Nil when the episode did not end
  /// with it: it was made so long ago that its own Undo was over.
  public init?(
    episodeId: String, last: (skip: AdSkip, at: Double)?, duration: Double?, now: Double
  ) {
    guard let last else { return nil }
    let ranToTheEnd = duration.map { last.skip.target >= $0 - 1 } ?? false
    let limit = ranToTheEnd ? Self.slowEnd : AdSkipper.undoSeconds + AdSkipper.undoGrace
    guard now - last.at <= limit else { return nil }
    self.episodeId = episodeId
    skip = last.skip
    startedAt = now
  }

  /// Whether the Undo of a button that is offered for `seconds` still counts.
  public func counts(now: Double, within seconds: Double) -> Bool {
    now - startedAt <= seconds + AdSkipper.undoGrace
  }

  /// How long the note of a skip made at `time` in the next episode waits, because this one's is
  /// shown first. Its own Undo counts for that much longer.
  public func wait(forSkipAt time: Double) -> Double {
    max(0, startedAt + Self.noteSeconds - time)
  }
}
