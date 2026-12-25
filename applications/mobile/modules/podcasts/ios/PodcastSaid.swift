// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// What was said in the episodes of the last thirty days, for the ad reader: an ad is said word for
// word in many episodes, and what a show talks about hardly ever is (PodcastAds' SaidBefore). The
// phone keeps it by itself in `Podcasts/said/`, one file for each episode that has a whole
// transcript: a number for every seven words in a row, never the words (SaidShelf, up to 48 MB).
// Read and written only from the finder's background tasks, never on the main actor.
import Foundation
import PodcastAds
import PodcastDownloads
import PodcastTranscripts

enum PodcastSaid {
  static let shelf = SaidShelf(
    folder: FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("Podcasts", isDirectory: true)
      .appendingPathComponent("said", isDirectory: true))

  /// The phone's own finders, told what was said in the episodes before this one.
  static func finders(for episode: String) -> LocalAds {
    PodcastTeaching.shared.files.local.told { shelf.said(before: episode) }
  }

  /// Remembers what the episode said. Once for each episode: asking again costs next to nothing.
  static func remember(_ episode: String, transcript: Transcript, at time: Date = Date()) {
    shelf.remember(
      episode, show: EpisodeShows.shared.show(for: episode) ?? "",
      lines: transcript.lines.map(\.text), now: time)
  }

  /// Remembers the downloads whose transcript was made before the phone kept any of this, one
  /// after another. A download that is kept for longer than the memory lasts is not remembered
  /// again.
  static func rememberDownloads() {
    guard let downloads = PodcastDownloader.shared.store else { return }
    let first = Date(timeIntervalSinceNow: -SaidShelf.days * 86400)
    for entry in downloads.entries() where entry.updatedAt > first && !shelf.has(entry.episodeId) {
      autoreleasepool {
        let stores = PodcastAdFinder.shared.stores(for: entry.episodeId, in: downloads)
        guard let transcript = stores?.1.loadTranscript() else { return }
        remember(entry.episodeId, transcript: transcript, at: entry.updatedAt)
      }
    }
  }
}
