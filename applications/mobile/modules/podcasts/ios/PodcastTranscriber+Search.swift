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
    let found = await onlyNewest("everywhere") { [self] in
      TranscriptSearch.search(query, episodes: transcripts(only: nil))
    }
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
    let found = await onlyNewest("show") { [self] in
      TranscriptSearch.ranked(query, episodes: transcripts(only: wanted))
    }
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

  /// Runs a search in the background and ends the one before it on the same page, which reads no
  /// further file: the listener has typed on, and nobody waits for its answer.
  private func onlyNewest<Found: Sendable>(
    _ page: String, _ search: @escaping @Sendable () -> [Found]
  ) async -> [Found] {
    let task = Task.detached(priority: .userInitiated) { search() }
    let endBefore = lock.withLock { () -> (@Sendable () -> Void)? in
      defer { endSearch[page] = { task.cancel() } }
      return endSearch[page]
    }
    endBefore?()
    return await task.value
  }

  /// The lines of every finished transcript of a downloaded episode (only those in `only`, when
  /// given), each read when the search comes to it.
  private func transcripts(
    only: Set<String>?
  ) -> some Sequence<(id: String, lines: [TranscriptLine])> {
    let downloads = PodcastDownloader.shared.store
    return all().lazy.prefix { _ in !Task.isCancelled }
      .compactMap { info -> (id: String, lines: [TranscriptLine])? in
        guard info["state"] as? String == "done", let id = info["episodeId"] as? String,
          only?.contains(id) ?? true,
          let entry = downloads?.entry(for: id),
          case .downloaded(_, let sha, _, _) = entry.state,
          let folder = try? downloads?.folder(for: id),
          let lines = TranscriptStore(folder: folder, sha256: sha).loadLines()
        else { return nil }
        return (id: id, lines: lines)
      }
  }
}
