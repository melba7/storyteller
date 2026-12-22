// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The listening stats of the Books section, counted in Swift so they count with the screen locked
// and no JavaScript. The book's player says when it plays and when it stops, and each second while
// it plays, which is also how another speed is noticed. The values and rules are PodcastPlayback's
// BookListening and BookListenClock. They are saved as `Podcasts/book-stats.json`: at most every
// 30 seconds while a book plays, and when it stops.

import Foundation
import PodcastPlayback
import Readium

final class BookStatsStore: @unchecked Sendable {
  static let shared = BookStatsStore()

  private static let saveEvery = 30.0

  private static var url: URL {
    StatsStore.url.deletingLastPathComponent().appendingPathComponent("book-stats.json")
  }

  private let lock = NSLock()
  private var listening = BookListeningFile.load(from: BookStatsStore.url)
  private var clock = BookListenClock()
  private var dirty = false
  private var lastSave = ProcessInfo.processInfo.systemUptime
  private var watching = false
  private var lastHeard = Date.distantPast

  private init() {}

  /// Whether the book played until a moment ago.
  var playedJustNow: Bool {
    lock.lock()
    defer { lock.unlock() }
    return Date().timeIntervalSince(lastHeard) < 5
  }

  /// Registers with the book's player, once.
  func watchTheBook() {
    lock.lock()
    defer { lock.unlock() }
    guard !watching else { return }
    watching = true
    Task {
      await AudiobookPlayerActor.shared.lofiObserveState { BookStatsStore.shared.count($0) }
    }
  }

  /// Counts up to now what the book's player was doing, and remembers what it does from now on.
  private func count(_ state: LofiNarratorState?) {
    lock.lock()
    defer { lock.unlock() }
    let now = ProcessInfo.processInfo.systemUptime
    let playing = state?.isPlaying ?? false
    let heard = clock.mark(
      at: now, playing: playing, book: state?.track.bookUuid, rate: state?.rate ?? 1)
    if let heard {
      lastHeard = Date()
      listening.add(heard, at: lastHeard)
      dirty = true
    }
    if dirty, !playing || now - lastSave >= Self.saveEvery { saveLocked() }
  }

  private func saveLocked() {
    do {
      try BookListeningFile.save(listening, to: Self.url)
      dirty = false
      lastSave = ProcessInfo.processInfo.systemUptime
    } catch {
      NSLog("Podcasts: the books' stats could not be saved: \(error)")
    }
  }

  // MARK: The app

  func reset() {
    lock.lock()
    defer { lock.unlock() }
    listening = BookListening()
    // A second that began before the reset doesn't count after it.
    clock = BookListenClock()
    saveLocked()
  }

  /// The stats as a plain object.
  func object() -> [String: Any] {
    lock.lock()
    defer { lock.unlock() }
    return [
      "listened": listening.stats.listened, "savedBySpeed": listening.stats.savedBySpeed,
      "days": listening.stats.days, "books": listening.books,
    ]
  }
}
