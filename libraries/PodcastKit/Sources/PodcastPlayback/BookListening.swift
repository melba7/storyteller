// LOFI-FORK: the listening stats of the Books section (see FORK.md). Plain values, no AVFoundation,
// so they test on Linux. They stand here because they are the podcasts' stats with one thing more,
// the time per book. The app saves them in `Podcasts/book-stats.json` and shows them in the Books
// section's Settings.
import Foundation

/// How long the listener has listened to books, in all, by day and by book.
public struct BookListening: Codable, Sendable, Equatable {
  /// The time in all and by day, and what a faster speed saved. Books use nothing else of it.
  public private(set) var stats = ListeningStats()
  /// Seconds listened per book, keyed by the book's uuid.
  public private(set) var books: [String: Double] = [:]

  public init() {}

  public mutating func add(
    _ heard: BookListenClock.Heard, at date: Date, calendar: Calendar = .current
  ) {
    guard heard.listened.isFinite, heard.listened > 0 else { return }
    stats.addListened(heard.listened, at: date, calendar: calendar)
    stats.addSaved(.speed, heard.bySpeed)
    books[heard.book, default: 0] += heard.listened
  }

  private enum Keys: String, CodingKey { case stats, books }

  public init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: Keys.self)
    stats = (try? c.decodeIfPresent(ListeningStats.self, forKey: .stats)) ?? ListeningStats()
    let saved = (try? c.decodeIfPresent([String: Double].self, forKey: .books)) ?? [:]
    books = saved.filter { !$0.key.isEmpty && $0.value.isFinite && $0.value > 0 }
  }

  public func encode(to encoder: Encoder) throws {
    var c = encoder.container(keyedBy: Keys.self)
    try c.encode(stats, forKey: .stats)
    try c.encode(books, forKey: .books)
  }
}

/// `book-stats.json`, beside the podcasts' `stats.json`.
public enum BookListeningFile {
  /// What `file` holds. A missing or unreadable file means nothing was listened to yet.
  public static func load(from file: URL) -> BookListening {
    guard let data = try? Data(contentsOf: file) else { return BookListening() }
    return (try? JSONDecoder().decode(BookListening.self, from: data)) ?? BookListening()
  }

  public static func save(_ listening: BookListening, to file: URL) throws {
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys, .prettyPrinted]
    let data = try encoder.encode(listening)
    try FileManager.default.createDirectory(
      at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    try data.write(to: file, options: .atomic)
  }
}

/// Turns what the book's player says (playing, paused, another book, another speed) into time
/// listened. It is told at each change and each second while a book plays, so a stretch that is
/// cut off by the app's end is counted up to its last second.
public struct BookListenClock: Sendable, Equatable {
  public struct Heard: Sendable, Equatable {
    public let book: String
    public let listened: Double
    public let bySpeed: Double

    public init(book: String, listened: Double, bySpeed: Double) {
      self.book = book
      self.listened = listened
      self.bySpeed = bySpeed
    }
  }

  private struct Stretch: Sendable, Equatable {
    let since: Double
    let book: String
    let rate: Double
  }

  /// The fastest speed the player has, so a wild rate can't count more than that.
  private static let fastest = 4.0
  /// The most one piece counts. Pieces are a second long; a much longer one means that the player
  /// stopped without a word, such as when its book is taken away while it plays.
  private static let longestPiece = 30.0

  private var stretch: Stretch?

  public init() {}

  /// Counts the time since the last mark and, while a book plays, starts the next piece. `now` is
  /// a steady clock such as the system uptime.
  public mutating func mark(at now: Double, playing: Bool, book: String?, rate: Double) -> Heard? {
    let ended = stretch
    if playing, now.isFinite, let book, !book.isEmpty {
      stretch = Stretch(since: now, book: book, rate: rate)
    } else {
      stretch = nil
    }
    guard let ended, now.isFinite, now > ended.since else { return nil }
    let elapsed = min(now - ended.since, Self.longestPiece)
    let faster = ended.rate.isFinite ? max(0, min(ended.rate, Self.fastest) - 1) : 0
    return Heard(book: ended.book, listened: elapsed, bySpeed: elapsed * faster)
  }
}
