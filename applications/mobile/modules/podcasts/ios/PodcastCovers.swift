// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The small cover kept beside an episode's download (`cover.jpg`, PodcastDownloads'
// DownloadStore+Cover.swift), so the lock screen has a picture with no signal. It is saved when a
// download is filed and when the lock screen fetches the picture of the playing episode. The size
// rule is PodcastKit's CoverSize; the drawing is here.

import Foundation
import ImageIO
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

  /// Notes where an episode's picture is, for the day its download is filed. A new address for an
  /// episode that already has a filed download with no cover is a picture that can be fetched
  /// now, so it is (the filing found no address before).
  func remember(_ address: String?, for episodeId: String) {
    guard DownloadFile.isSafeEpisodeId(episodeId) else { return }
    let before = addresses.address(for: episodeId)
    addresses.remember(address, for: episodeId)
    if addresses.address(for: episodeId) != before { fileIfNeeded(episodeId) }
  }

  /// A download is filed (any kind), or its picture's address became known: saves its cover when
  /// it has none. Not in Low Data Mode, and with "Download only on Wi-Fi" on only on Wi-Fi (the
  /// downloader's own rule). It never holds the download up: a detached task that ignores every
  /// error.
  func fileIfNeeded(_ episodeId: String) {
    guard PodcastNetwork.shared.mayFetchAhead, let store = PodcastDownloader.shared.store,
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

  /// The picture at most 600 px on its longest side (never enlarged), as a JPEG. ImageIO makes
  /// the small picture straight from the data, so a huge one is never decoded whole.
  static func shrunk(_ data: Data, longestSide: Int = CoverSize.longestSide) -> Data? {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      let width = (properties[kCGImagePropertyPixelWidth] as? NSNumber)?.doubleValue,
      let height = (properties[kCGImagePropertyPixelHeight] as? NSNumber)?.doubleValue,
      let longest = CoverSize.scaled(width: width, height: height, longestSide: longestSide)
        .map({ max($0.width, $0.height) })
    else { return nil }
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: longest,
    ]
    guard let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    else { return nil }
    let image = UIImage(cgImage: thumbnail)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    // A picture with see-through parts gets a white ground, not black.
    format.opaque = true
    let box = CGRect(x: 0, y: 0, width: thumbnail.width, height: thumbnail.height)
    let renderer = UIGraphicsImageRenderer(size: box.size, format: format)
    return renderer.jpegData(withCompressionQuality: quality) { context in
      UIColor.white.setFill()
      context.fill(box)
      image.draw(in: box)
    }
  }
}
