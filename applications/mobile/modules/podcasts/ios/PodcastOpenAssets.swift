// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Downloaded episodes that are opened before they play. Skipping ads needs the exact times of a
// file, and iOS reads a whole MP3 for them each time it opens it: a good part of the silence
// between a tap on Play and the first sound, and of the one between two episodes of Up Next. So
// the episode that the mini player shows after a start, and the next one of Up Next when the
// playing one is nearly over, are opened ahead and handed to the player as they are. A file's name
// is the hash of its bytes, so an opened file is always the one that is asked for.
import AVFoundation

@MainActor
final class PodcastOpenAssets {
  static let shared = PodcastOpenAssets()

  /// How long before an episode's end the next one is opened, in seconds.
  static let lead: Double = 60
  /// One for the mini player and one for Up Next: an opened file holds the times of all its parts.
  private static let most = 2

  private var opened: [AVURLAsset] = []

  private init() {}

  /// The precise option makes iOS read the file's frame table when it opens it, so a seek (an ad
  /// skip) lands where it should also on a file whose bitrate changes. Without it, iOS guesses the
  /// byte from the average bitrate.
  private static func asset(_ file: URL) -> AVURLAsset {
    AVURLAsset(url: file, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
  }

  /// Opens the download of an episode now, in the background. Nothing happens without one.
  func open(_ episodeId: String) {
    guard let file = PodcastDownloader.shared.localFile(for: episodeId),
      !opened.contains(where: { $0.url == file })
    else { return }
    let asset = Self.asset(file)
    opened.append(asset)
    if opened.count > Self.most { opened.removeFirst() }
    Task.detached(priority: .utility) { _ = try? await asset.load(.duration, .tracks) }
  }

  /// The asset for a player item: the opened one (which may still be reading), else a new one.
  func take(_ file: URL) -> AVURLAsset {
    guard let at = opened.firstIndex(where: { $0.url == file }) else { return Self.asset(file) }
    return opened.remove(at: at)
  }
}
