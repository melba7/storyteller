// LOFI-FORK: the phone's memory of what was said, on disk (see FORK.md and SaidBefore.swift).
// Foundation only.
import Foundation

/// The episodes that `SaidBefore` compares with: a folder with one file for each, never the words
/// themselves but a number for each passage (`SaidPassages`), about 70 KB for an hour of talk.
/// Episodes heard more than `days` ago go, and the oldest go first when all together are too
/// big. A file that cannot be read is an episode that is not remembered. Safe from any thread; it reads
/// and writes files, so not for the main one.
public final class SaidShelf: @unchecked Sendable {
  /// How long an episode is remembered, as when the reader was taught (`teach_said.py`).
  public static let days = 30.0
  /// All files together are no bigger than this.
  public static let mostBytes = 48 << 20

  /// The first line of a file. The passages come right after it.
  private struct Head: Codable {
    var version: Int
    var show: String
    /// When it was remembered, in seconds since 1970.
    var at: Double
  }

  private struct Known {
    var episode: SaidBefore.Episode
    var at: Double
  }

  private let folder: URL
  private let mostBytes: Int
  private let lock = NSLock()
  /// The files by their names, read when first asked for.
  private var known: [String: Known]?

  public init(folder: URL, mostBytes: Int = SaidShelf.mostBytes) {
    self.folder = folder
    self.mostBytes = mostBytes
  }

  /// What was said in the remembered episodes, without `episode` itself: when its ads are looked for
  /// again, its own words are no sign of an ad.
  public func said(before episode: String) -> SaidBefore {
    lock.withLock {
      let own = Self.name(of: episode)
      return SaidBefore(episodes: read().filter { $0.key != own }.map(\.value.episode))
    }
  }

  /// Whether the episode is remembered already.
  public func has(_ episode: String) -> Bool {
    lock.withLock { read()[Self.name(of: episode)] != nil }
  }

  /// Remembers what the episode said, from its whole transcript. The first time counts: its age is
  /// not renewed.
  public func remember(_ episode: String, show: String, lines: [String], now: Date = Date()) {
    guard !has(episode) else { return }
    let passages = SaidPassages(lines: lines)
    let at = now.timeIntervalSince1970
    guard passages.count > 0,
      let head = try? JSONEncoder().encode(Head(version: 1, show: show, at: at))
    else { return }
    let name = Self.name(of: episode)
    lock.withLock {
      var all = read()
      do {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var place = folder
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? place.setResourceValues(values)
        try (head + Data([Self.lineBreak]) + passages.data).write(to: file(name), options: .atomic)
      } catch {
        NSLog("Podcasts: what an episode said could not be kept: \(error)")
        return
      }
      // The passages are read back from the file, so they take no memory.
      all[name] = Self.load(file(name))
      known = all
      forget(before: at - Self.days * 86400)
    }
  }

  // MARK: The files. The caller holds the lock.

  private static let ending = "said"
  private static let lineBreak: UInt8 = 0x0A

  /// A file's name says nothing about its episode.
  private static func name(of episode: String) -> String {
    String(SaidPassages.number(of: episode), radix: 16)
  }

  private func file(_ name: String) -> URL {
    folder.appendingPathComponent(name).appendingPathExtension(Self.ending)
  }

  private func read() -> [String: Known] {
    if let known { return known }
    let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
    var all: [String: Known] = [:]
    for url in files where url.pathExtension == Self.ending {
      all[url.deletingPathExtension().lastPathComponent] = Self.load(url)
    }
    known = all
    return all
  }

  private static func load(_ url: URL) -> Known? {
    guard let data = try? Data(contentsOf: url, options: .mappedIfSafe),
      let end = data.firstIndex(of: lineBreak),
      let head = try? JSONDecoder().decode(Head.self, from: data[..<end]), head.version == 1,
      let passages = SaidPassages(data: data[(end + 1)...])
    else { return nil }
    return Known(episode: SaidBefore.Episode(show: head.show, passages: passages), at: head.at)
  }

  /// Drops the episodes from before `time`, and the oldest ones while all together are too big.
  private func forget(before time: Double) {
    guard var all = known else { return }
    var bytes = all.values.reduce(0) { $0 + $1.episode.passages.data.count }
    for (name, one) in all.sorted(by: { $0.value.at < $1.value.at }) {
      guard one.at < time || bytes > mostBytes else { break }
      try? FileManager.default.removeItem(at: file(name))
      bytes -= one.episode.passages.data.count
      all[name] = nil
    }
    known = all
  }
}
