// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The small cover kept beside an episode's download (`cover.jpg`, PodcastDownloads'
// DownloadStore+Cover.swift), so the lock screen has a picture with no signal. It is saved when a
// download is filed and when the lock screen fetches the picture of the playing episode. The size
// rule is PodcastKit's CoverSize; the drawing is here.

import Foundation
import PodcastDownloads
import UIKit

final class PodcastCovers: @unchecked Sendable {
  static let shared = PodcastCovers()

  /// The JPEG quality of a saved cover.
  private static let quality: CGFloat = 0.8

  private let addresses = EpisodeCovers(
    url: FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("Podcasts", isDirectory: true)
      .appendingPathComponent(EpisodeCovers.fileName))
  private let lock = NSLock()
  /// Episodes whose cover is being fetched now, so one filing does not fetch it twice.
  private var fetching = Set<String>()

  /// Notes where an episode's picture is, for the day its download is filed.
  func remember(_ address: String?, for episodeId: String) {
    guard DownloadFile.isSafeEpisodeId(episodeId) else { return }
    addresses.remember(address, for: episodeId)
  }

  /// A download is filed (any kind): saves its cover when it has none and the phone has a
  /// connection. It never holds the download up: a detached task that ignores every error.
  func fileIfNeeded(_ episodeId: String) {
    guard PodcastNetwork.shared.hasConnection, let store = PodcastDownloader.shared.store,
      store.hasFolder(for: episodeId), store.coverFile(for: episodeId) == nil,
      let address = addresses.address(for: episodeId), let url = URL(string: address)
    else { return }
    let start = lock.withLock { fetching.insert(episodeId).inserted }
    guard start else { return }
    Task.detached(priority: .utility) {
      _ = await Self.fromNetwork(url, episodeId: episodeId)
      self.lock.withLock { _ = self.fetching.remove(episodeId) }
    }
  }

  /// The saved cover's bytes, read off the main thread, or nil.
  static func saved(_ episodeId: String) async -> Data? {
    await Task.detached(priority: .utility) {
      guard let file = PodcastDownloader.shared.store?.coverFile(for: episodeId) else { return nil }
      return try? Data(contentsOf: file)
    }.value
  }

  /// Fetches a picture, shrinks it to a cover and saves it when the episode has a download folder.
  /// Returns the small JPEG (also when there is no folder to keep it in), or nil.
  static func fromNetwork(_ url: URL, episodeId: String) async -> Data? {
    await Task.detached(priority: .utility) {
      guard let data = await ArtworkLoader.data(url), let jpeg = shrunk(data) else { return nil }
      PodcastDownloader.shared.store?.saveCover(jpeg, for: episodeId)
      return jpeg
    }.value
  }

  /// The picture drawn at most 600 px on its longest side (never enlarged), as a JPEG.
  private static func shrunk(_ data: Data) -> Data? {
    guard let image = UIImage(data: data),
      let size = CoverSize.scaled(
        width: Double(image.size.width * image.scale),
        height: Double(image.size.height * image.scale))
    else { return nil }
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    // A picture with see-through parts gets a white ground, not black.
    format.opaque = true
    let box = CGRect(x: 0, y: 0, width: size.width, height: size.height)
    let renderer = UIGraphicsImageRenderer(size: box.size, format: format)
    return renderer.jpegData(withCompressionQuality: quality) { context in
      UIColor.white.setFill()
      context.fill(box)
      image.draw(in: box)
    }
  }
}
