// LOFI-FORK: which show each episode is of (see FORK.md).
//
// The ad finder and the head scan know an episode by its id, and the ads they remember are
// remembered by show. The player notes the show and its name when it loads an episode, and this keeps
// the notes in one small file (`episode-shows.json`): the newest 500, in the order they were noted.
import Foundation

public final class EpisodeShows: @unchecked Sendable {
  public static let fileName = "episode-shows.json"
  public static let most = 500

  private struct Note: Codable, Equatable {
    var episode: String
    var show: String
    /// The show's name, when whoever noted the episode knew it.
    var name: String?
  }

  private let url: URL
  private let lock = NSLock()
  private var notes: [Note]
  /// Where the file is written. Nil: before `remember` returns.
  private let queue: DispatchQueue?

  /// `queue` has to be a serial one, so the newest notes are written last.
  public init(url: URL, writesOn queue: DispatchQueue? = nil) {
    self.url = url
    self.queue = queue
    if let data = try? Data(contentsOf: url),
      let saved = try? JSONDecoder().decode([Note].self, from: data)
    {
      notes = Array(saved.suffix(Self.most))
    } else {
      notes = []
    }
  }

  public var count: Int { lock.withLock { notes.count } }

  public func show(for episodeId: String) -> String? {
    lock.withLock { notes.last { $0.episode == episodeId }?.show }
  }

  /// The name of a show, as it was noted last. Nil when no episode of it was noted with its name.
  public func name(ofShow show: String) -> String? {
    lock.withLock { notes.last { $0.show == show && $0.name != nil }?.name }
  }

  /// Notes the show of an episode, as the newest note. A missing or empty show leaves what was
  /// noted alone, so a start that does not know the show never erases it. Without a name the show
  /// keeps the one it was noted with last.
  public func remember(_ show: String?, name: String? = nil, for episodeId: String) {
    guard let show, !show.isEmpty else { return }
    lock.withLock {
      let before = notes.last { $0.show == show && $0.name != nil }?.name
      let name = name.flatMap { $0.isEmpty ? nil : $0 } ?? before
      notes.removeAll { $0.episode == episodeId }
      notes.append(Note(episode: episodeId, show: show, name: name))
      if notes.count > Self.most { notes.removeFirst(notes.count - Self.most) }
    }
    if let queue { queue.async { self.write() } } else { write() }
  }

  private func write() {
    let notes = lock.withLock { self.notes }
    // The folder may not exist yet (the first note of a new install), as in KnownAds.save.
    try? FileManager.default.createDirectory(
      at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    if let data = try? JSONEncoder().encode(notes) { try? data.write(to: url, options: .atomic) }
  }
}
