// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Chapters made by the phone for a downloaded episode that has none of its own (none from the
// feed, none in the file). They are cut from the finished transcript where the talk changes
// subject, never inside an ad (PodcastChapters' ChapterMaker), and named by Apple's on-device
// model when it can be asked, else by the chapter's first words. They are kept as
// `chapters.made.json` in the episode's download folder, so they go with the download. The work
// runs in the ad finder's worker, after its ad work, so the on-device model is never used by two
// things at once. It never blocks playback, and it follows the ad finder's rules for when the
// phone may work (the app is open or playing or iOS gave a turn; Low Power Mode and heat only let
// the playing episode through). Chapters are made again when the episode's ads changed, and
// titled again (up to three times) while their titles are the chapter's first words.
import Foundation
import PodcastAds
import PodcastAdsOnDevice
import PodcastChapters
import PodcastDownloads
import PodcastTranscripts

final class PodcastMadeChapters: @unchecked Sendable {
  static let shared = PodcastMadeChapters()

  /// How long the model may take over one title.
  private static let titleSeconds: UInt64 = 30
  /// How many words of the chapter the model reads to name it.
  private static let titleWords = 120

  private init() {}

  /// The episode's saved made chapters (none when there is no file, or it is of another audio).
  func saved(_ episodeId: String) async -> [Chapter] {
    await Task.detached(priority: .utility) { Self.read(episodeId)?.asChapters ?? [] }.value
  }

  /// Asks for the episode's chapters to be made, or made again, or titled, when the ad finder's
  /// worker is free (the on-device model is never used by two things at once). Only for an
  /// episode the player knows has no chapters address of the feed. Safe to call often: it does
  /// nothing when the saved chapters are right.
  func makeIfNeeded(_ episodeId: String) {
    PodcastAdFinder.shared.wantChapters(episodeId)
  }

  /// Makes the chapters now, in the ad finder's worker, and tells the player when there are some.
  func run(_ episodeId: String) async {
    let made = await make(episodeId)
    guard !made.isEmpty else { return }
    await MainActor.run { PodcastPlayer.shared.madeChaptersArrived(made, for: episodeId) }
  }

  // MARK: Making

  private func make(_ id: String) async -> [Chapter] {
    guard let store = PodcastDownloader.shared.store,
      let (ads, transcripts) = PodcastAdFinder.shared.stores(for: id, in: store),
      let place = Self.location(id, store), let local = store.localFile(for: id)
    else { return [] }
    let existing = Self.read(id)
    // The Mac's prepared copies may have ads and no transcript: nothing to read from then.
    guard let transcript = transcripts.loadTranscript(),
      let found = ads.load(detector: PodcastAdFinder.detectorName), mayWork(id)
    else { return existing?.asChapters ?? [] }
    let spans = found.ads.filter { !found.isUndone($0) }.map { (start: $0.start, end: $0.end) }
    let fingerprint = MadeChaptersFile.fingerprint(of: spans)
    let titler = AppleChapterTitles.make()

    // Chapters made around the same ads stay; their titles are asked for again only when they are
    // fallbacks and the model can be asked (the cuts do not change).
    if let existing, existing.adsFingerprint == fingerprint {
      guard existing.needsRetitling(modelAvailable: titler != nil), let titler else {
        return existing.asChapters
      }
      let ranges = existing.chapters.indices.map { index in
        (
          start: existing.chapters[index].start,
          end: existing.chapters[index].end ?? transcript.duration
        )
      }
      guard
        let named = await self.titles(
          ranges, kept: existing.chapters.map(\.title), titler: titler, transcript: transcript,
          spans: spans, id: id)
      else { return existing.asChapters }
      var file = existing
      file.version = MadeChaptersFile.currentVersion
      for index in file.chapters.indices { file.chapters[index].title = named.titles[index] }
      file.titledByModel = named.allFromModel
      file.attempts = existing.attempts + 1
      Self.save(file, id: id, store: store)
      return file.asChapters
    }

    guard await PodcastChapterSource.fromFile(local).isEmpty else { return [] }
    let cuts = ChapterMaker.make(lines: transcript.lines, duration: transcript.duration, ads: spans)
    guard !cuts.isEmpty else { return [] }
    var titles = cuts.map { ChapterTitle.fallback(from: $0.text) }
    var allFromModel = false
    if let titler {
      // Not allowed to go on (power, heat, the app left): nothing is saved, and the whole run is
      // made again later.
      guard
        let named = await self.titles(
          cuts.map { (start: $0.start, end: $0.end) }, kept: titles, titler: titler,
          transcript: transcript, spans: spans, id: id)
      else { return [] }
      titles = named.titles
      allFromModel = named.allFromModel
    }

    // The last chapter has no end of its own: it ends where the audio does.
    let entries = cuts.indices.map { index in
      MadeChaptersFile.Entry(
        start: cuts[index].start, end: index + 1 < cuts.count ? cuts[index].end : nil,
        title: titles[index])
    }
    let file = MadeChaptersFile(
      sha256: place.sha256, chapters: entries, titledByModel: allFromModel,
      attempts: titler == nil ? 0 : 1, adsFingerprint: fingerprint)
    Self.save(file, id: id, store: store)
    return file.asChapters
  }

  /// A title from the model for each chapter, where it answers; the others keep `kept`. Nil when
  /// the phone may not go on (then nothing is saved). `allFromModel` is whether every chapter got
  /// an answer.
  private func titles(
    _ ranges: [(start: Double, end: Double)], kept: [String], titler: ChapterTitling,
    transcript: Transcript, spans: [(start: Double, end: Double)], id: String
  ) async -> (titles: [String], allFromModel: Bool)? {
    var titles = kept
    var allFromModel = true
    for (index, range) in ranges.enumerated() {
      guard mayWork(id), !Task.isCancelled else { return nil }
      let words = ChapterMaker.openingText(
        lines: transcript.lines, ads: spans, start: range.start, end: range.end,
        words: Self.titleWords)
      if !words.isEmpty, let answer = await Self.ask(titler, words) {
        titles[index] = answer
      } else {
        allFromModel = false
      }
    }
    return (titles, allFromModel)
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

  private static func read(_ id: String) -> MadeChaptersFile? {
    guard let store = PodcastDownloader.shared.store, let place = location(id, store),
      let data = try? Data(contentsOf: place.file)
    else { return nil }
    return MadeChaptersFile.read(data, sha256: place.sha256)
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
