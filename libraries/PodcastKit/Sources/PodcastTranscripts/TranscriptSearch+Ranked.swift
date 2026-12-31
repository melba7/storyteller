// LOFI-FORK: the podcast transcripts' search rules (see FORK.md). Foundation only.
import Foundation

extension TranscriptSearch {
  /// How well one episode's transcript matches the typed words, for a search ranked by match.
  public struct EpisodeMatch: Sendable, Equatable {
    public var episodeId: String
    /// True when the words are said together as typed; false when only all of them are said in
    /// one line.
    public var phrase: Bool
    /// How many lines match.
    public var lines: Int
    /// The first few matching lines, in the order spoken.
    public var hits: [Hit]
  }

  /// Every episode that has a match, best first: the words said as a phrase before the words
  /// said apart, then the episode where they are said in more lines. Ties keep the order given.
  public static func ranked(
    _ query: String, episodes: some Sequence<(id: String, lines: [TranscriptLine])>
  ) -> [EpisodeMatch] {
    guard let words = queryWords(query) else { return [] }
    let found = episodes.compactMap { episode -> EpisodeMatch? in
      let matching = matchingLines(words, in: episode.lines)
      guard !matching.lines.isEmpty else { return nil }
      return EpisodeMatch(
        episodeId: episode.id, phrase: matching.phrase, lines: matching.lines.count,
        hits: hits(at: matching.lines, in: episode.lines))
    }
    return found.enumerated().sorted { a, b in
      if a.element.phrase != b.element.phrase { return a.element.phrase }
      if a.element.lines != b.element.lines { return a.element.lines > b.element.lines }
      return a.offset < b.offset
    }.map(\.element)
  }
}
