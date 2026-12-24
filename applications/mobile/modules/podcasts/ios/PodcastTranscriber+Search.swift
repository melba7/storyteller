// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Searches the words spoken in every finished transcript on the phone. The rules are
// PodcastTranscripts' TranscriptSearch; this reads the files and shapes the answer for the app.

import Foundation
import PodcastDownloads
import PodcastTranscripts

extension PodcastTranscriber {
  /// The hits for `query`, one object per hit with the episode's id, the line's start in
  /// seconds, its text and the lines before and after. Reads the files on a background
  /// thread, not the caller's.
  func search(_ query: String) async -> [[String: Any]] {
    // The task hands back Sendable values; the dictionaries for JavaScript are made here.
    let found = await Task.detached(priority: .userInitiated) { [self] in searchNow(query) }.value
    return found.flatMap { episode in
      episode.hits.map { hit -> [String: Any] in
        [
          "episodeId": episode.episodeId, "seconds": hit.start, "text": hit.text,
          "before": hit.before, "after": hit.after,
        ]
      }
    }
  }

  /// The episodes among `episodeIds` whose finished transcript has the words, best match first
  /// (TranscriptSearch.ranked): one object per episode with its id, whether the words are said
  /// as a phrase, how many lines match, and the first few hits. For the search on a show's page.
  func rankedSearch(_ query: String, episodeIds: [String]) async -> [[String: Any]] {
    let wanted = Set(episodeIds)
    let found = await Task.detached(priority: .userInitiated) { [self] in
      TranscriptSearch.ranked(query, episodes: transcripts(only: wanted))
    }.value
    return found.map { episode -> [String: Any] in
      [
        "episodeId": episode.episodeId, "phrase": episode.phrase, "lines": episode.lines,
        "hits": episode.hits.map { hit -> [String: Any] in
          [
            "episodeId": episode.episodeId, "seconds": hit.start, "text": hit.text,
            "before": hit.before, "after": hit.after,
          ]
        },
      ]
    }
  }

  private func searchNow(_ query: String) -> [TranscriptSearch.EpisodeHits] {
    TranscriptSearch.search(query, episodes: transcripts(only: nil))
  }

  /// The lines of every finished transcript of a downloaded episode (only those in `only`, when
  /// given).
  private func transcripts(only: Set<String>?) -> [(id: String, lines: [TranscriptLine])] {
    guard let downloads = PodcastDownloader.shared.store else { return [] }
    var episodes: [(id: String, lines: [TranscriptLine])] = []
    for info in all() {
      guard info["state"] as? String == "done", let id = info["episodeId"] as? String,
        only?.contains(id) ?? true,
        let entry = downloads.entry(for: id),
        case .downloaded(_, let sha, _, _) = entry.state,
        let folder = try? downloads.folder(for: id),
        let transcript = TranscriptStore(folder: folder, sha256: sha).loadTranscript()
      else { continue }
      episodes.append((id: id, lines: transcript.lines))
    }
    return episodes
  }
}
