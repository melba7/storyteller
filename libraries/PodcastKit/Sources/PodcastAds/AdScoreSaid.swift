// LOFI-FORK: what a phone would remember of the episodes before a scored one (see FORK.md and
// SaidBefore.swift). Foundation only.
import Foundation

/// The memory of what was said, for the episodes of a teaching folder: for each one the folder's
/// other episodes of the thirty days before it came out, as if a phone had heard them all.
final class ScoreSaid: @unchecked Sendable {
  private let episodes: [TeachingEpisode]
  private let lock = NSLock()
  /// What was made already: every row of the scorecard asks for the same episodes again.
  private var passages: [String: SaidPassages] = [:]
  private var memories: [String: SaidBefore] = [:]

  init(_ episodes: [TeachingEpisode]) {
    self.episodes = episodes.filter { $0.published != nil }
  }

  /// The finders with what was said before this episode, when their ad reader wants to know it.
  func told(_ local: LocalAds, _ episode: TeachingEpisode) -> LocalAds {
    local.told { lock.withLock { memory(before: episode) } }
  }

  /// The caller holds the lock.
  private func memory(before episode: TeachingEpisode) -> SaidBefore {
    guard let at = episode.published else { return SaidBefore() }
    if let known = memories[episode.id] { return known }
    let heard = episodes.filter { other in
      other.published.map { $0 < at && $0 >= at - SaidShelf.days * 86400 } ?? false
    }
    let made = SaidBefore(
      episodes: heard.map { SaidBefore.Episode(show: $0.feed, passages: passages(of: $0)) })
    memories[episode.id] = made
    return made
  }

  private func passages(of episode: TeachingEpisode) -> SaidPassages {
    if let known = passages[episode.id] { return known }
    let made = SaidPassages(lines: episode.transcript.lines.map(\.text))
    passages[episode.id] = made
    return made
  }
}
