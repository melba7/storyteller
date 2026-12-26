// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The ad finder's own layers, which need no Apple model: the ad net the Mac taught, or the word rules
// and the small word model where there is none (`LocalAds`), and the sounds the Mac taught, looked
// for in the downloaded file.
// Their ads go into the episode's ads files first, whatever the model can do afterwards. All of
// it runs in the finder's own background task, never on the main thread.
import Foundation
import PodcastAds
import PodcastAdsOnDevice
import PodcastAudioMatch
import PodcastDownloads
import PodcastTranscripts

extension PodcastAdFinder {
  // MARK: The local ads of an episode

  /// The ads the phone finds by itself in a whole transcript: the words (the ad net, or the rules
  /// and the small model) and the sounds of the downloaded file, joined. No sponsor names are
  /// passed: the finder has no cheap way to the episode's notes (the head scan has them from the
  /// player). The ads the memory knows (PodcastKnownAds) are joined with the words' ads, so they
  /// reach every file the local ads go into, as in the scorecard.
  func localAds(_ id: String, ads: AdsStore, transcript: Transcript) -> [FoundAd] {
    let local = PodcastSaid.finders(for: id)
    let words = local.ads(
      transcript: transcript, show: EpisodeShows.shared.show(for: id),
      episodeDuration: transcript.duration)
    return joined(
      id, words: words + remembered(id, words: transcript.words, beside: words, of: local),
      sounds: soundLook(id, sha256: ads.sha256), of: local)
  }

  /// The same for a transcript that is still being made, or its head (`limit` seconds).
  func localAds(
    _ id: String, ads: AdsStore, partial: PartialTranscript, limit: Double?
  ) -> [FoundAd] {
    let local = PodcastSaid.finders(for: id)
    let words = local.ads(partial: partial, show: EpisodeShows.shared.show(for: id), limit: limit)
    let looked = limit.map { limit in partial.words.filter { $0.end <= limit } } ?? partial.words
    return joined(
      id, words: words + remembered(id, words: looked, beside: words, of: local),
      sounds: soundLook(id, sha256: ads.sha256), of: local)
  }

  /// The ads the memory of ads finds whole in `words`, for the episode's show, as far as they count
  /// beside the ones the words gave (`LocalAds.counted`). None when the show is not known. An ad
  /// whose end is only a guess is left out.
  private func remembered(
    _ id: String, words: [TranscriptWord], beside found: [FoundAd], of local: LocalAds
  ) -> [FoundAd] {
    guard let show = EpisodeShows.shared.show(for: id) else { return [] }
    let use = KnownAdUse.from(PodcastKnownAds.shared.find(in: words, show: show), words: words)
    return local.counted(use, beside: found).filter { !use.provisional.contains($0) }
  }

  /// Joins the two lists and notes in the diary how many came from each, and in how many earlier
  /// episodes the ad reader could look for the same words (the numbers only).
  private func joined(
    _ id: String, words: [FoundAd], sounds: [FoundAd], of local: LocalAds
  ) -> [FoundAd] {
    let before = local.net?.said.episodes.count ?? 0
    PodcastTimeline.mark(
      id,
      "local finders: \(words.count) ads from words, \(sounds.count) from sounds, \(before) episodes before"
    )
    return AdJoin.join(words + sounds)
  }

  /// Adds the local ads to the episode's partial ads file. They never claim to cover any of the
  /// transcript (`coveredUntil` is how far the model got). True when the file changed. With
  /// `heard` (`newestLook`) they take the place of what an earlier look said.
  @discardableResult
  func addLocalToPartial(
    _ local: [FoundAd], ads: AdsStore, duration: Double, heard: Double? = nil
  ) -> Bool {
    // What the Mac's map gave for this very file goes in with them (PodcastEpisodeMaps.swift), so
    // the playing episode skips those ads while its transcript is still being made.
    LocalAdsFile.addToPartial(
      local + PodcastEpisodeMaps.shared.known(sha256: ads.sha256), store: ads,
      detector: Self.detectorName,
      detectorVersion: detector?.version ?? LocalAdsFile.localVersion,
      osVersion: ProcessInfo.processInfo.operatingSystemVersionString, duration: duration,
      covered: 0, heard: heard)
  }

  /// `heard`, how far a new look (`localAds`) heard the episode, where that look takes the place of
  /// the one before: where the ad net's list stands alone. Nil elsewhere, and for an episode the
  /// Mac marked the night before: the head scan put those marks into the file, and only the full
  /// pass gives them again.
  func newestLook(_ id: String, heard: Double) -> Double? {
    guard Self.netStandsAlone(forEpisode: id),
      PodcastTeaching.shared.aheadEntry(episode: id) == nil
    else { return nil }
    return heard
  }

  /// The playing episode's player skips from the ads files at once.
  func refreshIfPlaying(_ id: String) {
    guard lock.withLock({ urgent == id }) else { return }
    Task { @MainActor in PodcastPlayer.shared.adSkipping.refresh() }
  }

  /// The model, or nil when it cannot be asked now (this system has none, or it is off,
  /// downloading or not eligible).
  func askableDetector() -> AdDetector? {
    guard AppleAds.unavailable() == nil else { return nil }
    return detector
  }

  // MARK: The sounds of a downloaded file

  /// The ads the taught sounds find in the episode's file, read once in this launch for each
  /// download (by its SHA-256). Reads the file, so never from the main thread. The same read
  /// also feeds the new sound finders when they may run (PodcastSoundPass), which keep what they
  /// found for the new finders' step (`addNewFinders`) and add nothing to this list.
  func soundLook(_ id: String, sha256: String) -> [FoundAd] {
    if let known = lock.withLock({ soundLooks[sha256] }) { return known }
    guard let file = PodcastDownloader.shared.localFile(for: id) else { return [] }
    let found = taughtSoundAds(id, sha256: sha256, file: file)
    lock.withLock { soundLooks[sha256] = found }
    return found
  }

  /// The taught sounds' ads: from the one pass when a new sound finder may run and the pass read
  /// the whole file, else as before. A pass that was stopped (the time of a new finder ran out, or
  /// one of its marks could not be written) gives only the Mac's hits so far, and an old finder's
  /// result must not be cut short by that: the file is read again, as today.
  private func taughtSoundAds(_ id: String, sha256: String, file: URL) -> [FoundAd] {
    guard let modes = newModes(id) else { return PodcastTeaching.shared.soundAds(inFile: file) }
    let pass = newSoundPass(id, modes: modes)
    guard !pass.consumers.subtracting([.mac]).isEmpty,
      let result = runSoundPass(id, sha256: sha256, file: file, pass: pass),
      result.ran.isSuperset(of: pass.consumers)
    else { return PodcastTeaching.shared.soundAds(inFile: file) }
    return NewAds.ads(ofSounds: result.mac)
  }

  /// What the sound pass is asked to do for this episode now.
  func newSoundPass(_ id: String, modes: NewModes) -> SoundPass {
    var pass = SoundPass()
    pass.mac = PodcastTeaching.shared.sounds
    pass.episode = id
    if modes.level(FinderNames.ownSound) != .off {
      pass.own = PodcastOwnSounds.shared.library(for: modes.show)
    }
    if modes.level(FinderNames.repeatSound) != .off {
      pass.older = PodcastRepeats.shared.olderPrints(show: modes.show, excluding: id)
      pass.wantsRepeats = true
      pass.printOf = (id, episodeDate(id))
    }
    pass.wantsJoints = modes.joints
    return pass
  }

  /// Reads the file once for every consumer in `pass`, with a guard mark on disk for each new
  /// finder that takes part and iOS holding time. The result is kept for this launch. Nil when
  /// the file cannot be read or no time was held.
  func runSoundPass(_ id: String, sha256: String, file: URL, pass: SoundPass) -> SoundPassResult? {
    var finders: [String] = []
    let wanted = pass.consumers
    if wanted.contains(.own) { finders.append(FinderNames.ownSound) }
    if wanted.contains(.repeats) || wanted.contains(.print) {
      finders.append(FinderNames.repeatSound)
    }
    if wanted.contains(.joints) { finders.append(FinderNames.joints) }
    let result = PodcastFinderGuard.shared.hold(finders, episode: id) { held -> SoundPassResult? in
      // A finder whose mark could not be written must not run.
      var allowed = pass
      if !held.finders.contains(FinderNames.ownSound) { allowed.own = AdSoundLibrary() }
      if !held.finders.contains(FinderNames.repeatSound) {
        allowed.older = []
        allowed.printOf = nil
      }
      if !held.finders.contains(FinderNames.joints) { allowed.wantsJoints = false }
      return allowed.run(file: file, stop: held.stop)
    }.flatMap { $0 }
    if let result {
      PodcastSoundPasses.shared.store(result, sha: sha256, stamp: soundStamp)
    }
    return result
  }

  /// What the new finders need of the file's one pass: the kept result, or a new pass when the
  /// first one did not run what is wanted now (the show was not known then).
  func soundResult(
    _ id: String, sha256: String, file: URL, modes: NewModes
  ) -> SoundPassResult? {
    let pass = newSoundPass(id, modes: modes)
    let needs = pass.consumers.subtracting([.mac])
    guard !needs.isEmpty else { return nil }
    if let known = PodcastSoundPasses.shared.result(sha: sha256, stamp: soundStamp, needs: needs) {
      return known
    }
    return runSoundPass(id, sha256: sha256, file: file, pass: pass)
  }

  var soundStamp: PodcastSoundPasses.Stamp {
    PodcastSoundPasses.Stamp(
      taught: PodcastTeaching.shared.soundsInstalls, own: PodcastOwnSounds.shared.revision)
  }

  /// When the episode was downloaded (what a print is dated by), else now.
  private func episodeDate(_ id: String) -> Double {
    if case .downloaded(_, _, _, let date)? = PodcastDownloader.shared.store?.entry(for: id)?.state
    {
      return date.timeIntervalSince1970
    }
    return Date().timeIntervalSince1970
  }

  /// A download that has no transcript yet: its sounds are looked for in the background, once in
  /// this launch, and what they find goes into its partial ads file. The files are read one after
  /// another, never several at once, and only while the finder may work (`allowedNow`); saving
  /// power, only the playing episode's file is read. The rest waits until the finder is started
  /// again (`startSoundLooks`, called by `kick`). A file that an earlier launch looked through with
  /// the sounds and finders of now is not read again (`soundLookKept`). Returns at once.
  func lookForSounds(_ id: String, ads: AdsStore) {
    // Every scan asks: what this launch knows already costs a lock and nothing more.
    guard lock.withLock({ soundLooks[ads.sha256] == nil && !soundLooking.contains(ads.sha256) })
    else { return }
    // A kept look is not queued, but its sha is noted all the same, so this launch asks no more.
    let kept = soundLookKept(id, ads: ads)
    let queued = lock.withLock { () -> Bool in
      guard soundLooks[ads.sha256] == nil, soundLooking.insert(ads.sha256).inserted, !kept else {
        return false
      }
      soundQueue.append((id: id, ads: ads))
      return true
    }
    if queued { startSoundLooks() }
  }

  /// Whether the note next to the download's audio says its file was looked through with the
  /// taught sounds installed now and the new finders that would read it now (SoundLookNote).
  private func soundLookKept(_ id: String, ads: AdsStore) -> Bool {
    guard let note = ads.loadSoundLook() else { return false }
    return note.stillGood(
      sha256: ads.sha256, library: PodcastTeaching.shared.soundsSha256,
      finders: soundLookFinders(newModes(id)))
  }

  /// The new finders that read a file along with the taught sounds under these modes, by name.
  private func soundLookFinders(_ modes: NewModes?) -> [String] {
    guard let modes else { return [] }
    var names: [String] = []
    if modes.level(FinderNames.ownSound) != .off { names.append(FinderNames.ownSound) }
    if modes.level(FinderNames.repeatSound) != .off { names.append(FinderNames.repeatSound) }
    if modes.joints { names.append(FinderNames.joints) }
    return names
  }

  /// Starts reading the waiting files for sounds when none is being read and the finder may work.
  func startSoundLooks() {
    guard allowedNow else { return }
    let start = lock.withLock { () -> Bool in
      guard !soundRunning, !soundQueue.isEmpty else { return false }
      soundRunning = true
      return true
    }
    guard start else { return }
    Task.detached(priority: .utility) { [self] in
      while let next = nextSoundLook() { lookedForSounds(next.id, ads: next.ads) }
    }
  }

  /// The next file to be read for sounds, or nil (and the reader stops) when none waits or the
  /// finder may not work now. The waiting files stay queued for the next start.
  private func nextSoundLook() -> (id: String, ads: AdsStore)? {
    let allowed = allowedNow
    let saving = PodcastPower.saving
    return lock.withLock {
      guard allowed, !soundQueue.isEmpty else {
        soundRunning = false
        return nil
      }
      // Saving power: only the playing episode's file is read.
      let wanted: Int? = saving ? soundQueue.firstIndex(where: { $0.id == urgent }) : 0
      guard let index = wanted else {
        soundRunning = false
        return nil
      }
      return soundQueue.remove(at: index)
    }
  }

  /// Reads one download's file for sounds and adds what they find to its partial ads file. Leaves
  /// a note next to the audio when the look is done, so the next launch does not read it again.
  private func lookedForSounds(_ id: String, ads: AdsStore) {
    // The scan may have queued it while the finders were not known (not allowed then): asked
    // again now, a kept look is left out, and its sha stays in `soundLooking`.
    if soundLookKept(id, ads: ads) { return }
    // The note is made before the read, so it never claims more than took part.
    let note = SoundLookNote(
      sha256: ads.sha256, library: PodcastTeaching.shared.soundsSha256,
      finders: soundLookFinders(newModes(id)))
    let found = soundLook(id, sha256: ads.sha256)
    lock.withLock { _ = soundLooking.remove(ads.sha256) }
    var added = false
    if !found.isEmpty {
      PodcastTimeline.mark(id, "local finders: 0 ads from words, \(found.count) from sounds")
      added = addLocalToPartial(found, ads: ads, duration: 0)
    }
    // A download whose file is gone was not looked through, so nothing is noted for it.
    if note.readsFile, PodcastDownloader.shared.localFile(for: id) != nil {
      try? ads.saveSoundLook(note)
    }
    guard added else { return }
    refreshIfPlaying(id)
    scan()
  }
}
