// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Chapters made by the phone for a downloaded episode that has none of its own (none from the
// feed, none in the file). They are cut from the finished transcript where the talk changes
// subject, never inside an ad (PodcastChapters' ChapterMaker), and named by Apple's on-device
// model when it can be asked, else by the chapter's first words. They are kept as
// `chapters.made.json` in the episode's download folder, so they go with the download. The work
// runs in a low-priority detached task, never blocks playback, and follows the ad finder's rules
// for when the phone may work (the app is open or playing or iOS gave a turn; Low Power Mode and
// heat only let the playing episode through).
import Foundation
import PodcastAds
import PodcastAdsOnDevice
import PodcastChapters
import PodcastDownloads

final class PodcastMadeChapters: @unchecked Sendable {
  static let shared = PodcastMadeChapters()

  /// How long the model may take over one title.
  private static let titleSeconds: UInt64 = 30
  /// How many words of the chapter the model reads to name it.
  private static let titleWords = 120

  private let lock = NSLock()
  /// Episodes whose chapters are being made now.
  private var working = Set<String>()

  private init() {}

  /// The episode's saved made chapters (none when there is no file, or it is of another audio).
  func saved(_ episodeId: String) async -> [Chapter] {
    await Task.detached(priority: .utility) { Self.read(episodeId) }.value
  }

  /// The episode's transcript and ad search are done, or it starts playing with both: makes its
  /// chapters in the background when it has none of its own, then tells the player. Safe to call
  /// often: one run at a time for each episode, and nothing when they are saved already.
  func makeIfNeeded(_ episodeId: String) {
    let first = lock.withLock { working.insert(episodeId).inserted }
    guard first else { return }
    Task.detached(priority: .utility) {
      let made = await self.make(episodeId)
      self.lock.withLock { _ = self.working.remove(episodeId) }
      guard !made.isEmpty else { return }
      await MainActor.run { PodcastPlayer.shared.madeChaptersArrived(made, for: episodeId) }
    }
  }

  // MARK: Making

  private func make(_ id: String) async -> [Chapter] {
    guard let store = PodcastDownloader.shared.store,
      let (ads, transcripts) = PodcastAdFinder.shared.stores(for: id, in: store),
      let place = Self.location(id, store), let local = store.localFile(for: id)
    else { return [] }
    let existing = Self.read(id)
    if !existing.isEmpty { return existing }
    // The Mac's prepared copies may have ads and no transcript: nothing to read from then.
    guard let transcript = transcripts.loadTranscript(),
      let found = ads.load(detector: PodcastAdFinder.detectorName), mayWork(id),
      await PodcastChapterSource.fromFile(local).isEmpty
    else { return [] }
    let spans = found.ads.filter { !found.isUndone($0) }.map { (start: $0.start, end: $0.end) }
    let cuts = ChapterMaker.make(lines: transcript.lines, duration: transcript.duration, ads: spans)
    guard !cuts.isEmpty else { return [] }

    let titler = AppleChapterTitles.make()
    var titles: [String] = []
    for cut in cuts {
      var title = ChapterTitle.fallback(from: cut.text)
      if let titler {
        // Not allowed to go on (power, heat, the app left): nothing is saved, and the whole
        // run is made again later with every title from the model.
        guard mayWork(id), !Task.isCancelled else { return [] }
        let words = ChapterMaker.openingText(
          lines: transcript.lines, ads: spans, start: cut.start, end: cut.end, words: Self.titleWords)
        if !words.isEmpty, let answer = await Self.ask(titler, words) { title = answer }
      }
      titles.append(title)
    }

    // The last chapter has no end of its own: it ends where the audio does.
    let entries = cuts.indices.map { index in
      MadeChaptersFile.Entry(
        start: cuts[index].start, end: index + 1 < cuts.count ? cuts[index].end : nil,
        title: titles[index])
    }
    let file = MadeChaptersFile(sha256: place.sha256, chapters: entries)
    Self.save(file, id: id, store: store)
    return file.asChapters
  }

  /// Whether the phone may work on this now: the finder's own rule for when it runs, and in Low
  /// Power Mode or a hot phone only for the episode that is playing.
  private func mayWork(_ id: String) -> Bool {
    let finder = PodcastAdFinder.shared
    return finder.allowedNow && (!PodcastPower.saving || finder.lock.withLock { finder.urgent == id })
  }

  /// One title from the model, or nil when it fails, refuses, gives nothing or takes too long.
  private static func ask(_ titler: ChapterTitling, _ text: String) async -> String? {
    await withTaskGroup(of: String?.self) { group in
      group.addTask { await titler.title(for: text) }
      group.addTask {
        try? await Task.sleep(nanoseconds: Self.titleSeconds * 1_000_000_000)
        return nil
      }
      let first = await group.next() ?? nil
      group.cancelAll()
      return first
    }
  }

  // MARK: The file

  /// Where the episode's made chapters are kept, and the audio they are made from.
  private static func location(_ id: String, _ store: DownloadStore) -> (sha256: String, file: URL)? {
    guard let entry = store.entry(for: id), case .downloaded(_, let sha, _, _) = entry.state,
      let folder = try? store.folder(for: id)
    else { return nil }
    return (sha, folder.appendingPathComponent(MadeChaptersFile.fileName))
  }

  private static func read(_ id: String) -> [Chapter] {
    guard let store = PodcastDownloader.shared.store, let place = location(id, store),
      let data = try? Data(contentsOf: place.file),
      let file = MadeChaptersFile.read(data, sha256: place.sha256)
    else { return [] }
    return file.asChapters
  }

  /// Keeps the file only for a download that is still there as it was: a folder is never made
  /// for it, and a file for a download removed or replaced meanwhile is taken back out.
  private static func save(_ file: MadeChaptersFile, id: String, store: DownloadStore) {
    guard let data = file.encoded(), store.hasFolder(for: id),
      let place = location(id, store), place.sha256 == file.sha256
    else { return }
    guard (try? data.write(to: place.file, options: .atomic)) != nil else { return }
    if location(id, store)?.sha256 != file.sha256 || !store.hasFolder(for: id) {
      try? FileManager.default.removeItem(at: place.file)
    }
  }
}
