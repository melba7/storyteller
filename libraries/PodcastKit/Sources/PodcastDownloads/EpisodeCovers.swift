// LOFI-FORK: where each episode's picture is (see FORK.md).
//
// The downloader files an episode when the app may be closed, with no screen to ask. The
// player, Up Next and the download call note the picture's address here, in one small file
// (`episode-covers.json`): the newest 300, in the order they were noted.
import Foundation

public final class EpisodeCovers: @unchecked Sendable {
  public static let fileName = "episode-covers.json"
  public static let most = 300

  private struct Note: Codable, Equatable {
    var episode: String
    var address: String
  }

  private let url: URL
  private let lock = NSLock()
  private var notes: [Note]

  public init(url: URL) {
    self.url = url
    if let data = try? Data(contentsOf: url),
      let saved = try? JSONDecoder().decode([Note].self, from: data)
    {
      notes = Array(saved.suffix(Self.most))
    } else {
      notes = []
    }
  }

  public var count: Int { lock.withLock { notes.count } }

  public func address(for episodeId: String) -> String? {
    lock.withLock { notes.last { $0.episode == episodeId }?.address }
  }

  /// Notes the picture of an episode. A missing or empty address leaves what was noted alone,
  /// and an address already noted is not written again.
  public func remember(_ address: String?, for episodeId: String) {
    guard let address, !address.isEmpty else { return }
    lock.withLock {
      if notes.last(where: { $0.episode == episodeId })?.address == address { return }
      notes.removeAll { $0.episode == episodeId }
      notes.append(Note(episode: episodeId, address: address))
      if notes.count > Self.most { notes.removeFirst(notes.count - Self.most) }
      try? FileManager.default.createDirectory(
        at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
      if let data = try? JSONEncoder().encode(notes) { try? data.write(to: url, options: .atomic) }
    }
  }
}
