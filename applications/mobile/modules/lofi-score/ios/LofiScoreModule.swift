// LOFI-FORK: the Storyteller Lofi fork's native module (see FORK.md).
//
// One atmosphere host per app. It follows the audiobook player through the hooks in
// modules/readium/ios/LofiNarratorBridge.swift and plays inside the narrator's own audio
// session: it never changes the session, Now Playing or the remote commands. The one thing
// it asks of the narrator is a short hold where the atmosphere swells or hushes.

import AVFoundation
import ExpoModulesCore
import LofiScoreHost
import Readium
import UIKit
import UniformTypeIdentifiers

/// A little more time for a copy to carry on after the app leaves the screen. iOS gives
/// about half a minute, not the whole of a long import. When it runs out the copy stops
/// after the current file and saves its place; the background task in
/// LofiBackgroundImport.swift, or the app coming back, carries on from there.
final class LofiBackgroundTime: @unchecked Sendable {
  private let lock = NSLock()
  private var task: UIBackgroundTaskIdentifier = .invalid

  @MainActor
  static func begin(_ name: String) -> LofiBackgroundTime {
    let time = LofiBackgroundTime()
    let task = UIApplication.shared.beginBackgroundTask(withName: name) { [weak time] in
      LofiScoreRuntime.shared.host.stopSync()
      time?.end()
    }
    time.lock.lock()
    time.task = task
    time.lock.unlock()
    return time
  }

  func end() {
    lock.lock()
    let task = self.task
    self.task = .invalid
    lock.unlock()
    guard task != .invalid else { return }
    DispatchQueue.main.async {
      UIApplication.shared.endBackgroundTask(task)
    }
  }
}

public final class LofiScoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LofiScore")

    OnCreate {
      LofiScoreRuntime.shared.start()
    }

    // Asking with `prepare` false leaves the sound engine unbuilt (Podcasts only wants the
    // folder's state); otherwise sounds that are on are loaded first, so the counts are true.
    AsyncFunction("getStatus") { (prepare: Bool?) async -> [String: Any] in
      await LofiScoreRuntime.shared.host.status(prepare: prepare ?? true).jsonObject()
    }

    AsyncFunction("setMutedInCar") { (muted: Bool) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setMutedInCar(muted)
      return await host.status().jsonObject()
    }

    // Shows the Files folder picker, copies the sounds into the app and keeps a link to the
    // folder, so whatever is added to it later (scores from the Mac, new sounds or tracks)
    // is copied without importing again. Resolves to null when the listener cancels.
    AsyncFunction("importSoundsFolder") { () async throws -> [String: Any]? in
      guard let folder = await LofiFolderPicker.pick() else { return nil }
      let background = await LofiBackgroundTime.begin("Importing sounds")
      defer { background.end() }
      let summary = try await LofiScoreRuntime.shared.host.linkSoundsFolder(folder)
      return [
        "folderName": summary.folderName,
        "recordings": summary.recordings,
        "scores": summary.scores,
        "atmosphereTracks": summary.atmosphereTracks,
        "notDownloaded": summary.notDownloaded,
      ]
    }

    // Looks at the linked sounds folder now and copies what is new. Resolves to null when
    // no folder is linked; rejects when the folder cannot be read.
    AsyncFunction("syncSoundsFolder") { () async throws -> [String: Any]? in
      let background = await LofiBackgroundTime.begin("Copying new sounds")
      defer { background.end() }
      guard let summary = try await LofiScoreRuntime.shared.host.syncSoundsFolder(reason: .manual) else { return nil }
      return [
        "folderName": summary.folderName,
        "added": summary.added,
        "updated": summary.updated,
        "notDownloaded": summary.notDownloaded,
        "scores": summary.scores,
        "atmosphereTracks": summary.atmosphereTracks,
        "recordings": summary.recordings,
        "fresh": summary.fresh,
        "description": summary.description,
      ]
    }

    // Forgets the linked folder; the sounds already copied stay.
    AsyncFunction("unlinkSoundsFolder") { () async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.unlinkSoundsFolder()
      return await host.status().jsonObject()
    }

    // Keeps a score fetched from the server (GET /api/v2/books/<id>/lofi-score) with the
    // book, and reads the book again with it when it is the one open. Rejects when the
    // text is not a score or the book is not on the device.
    AsyncFunction("installBookScore") { (bookUuid: String, score: String) async throws -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      try await host.installScore(Data(score.utf8), forBook: bookUuid)
      return await host.status().jsonObject()
    }

    // Back from the background: anything new in the linked folder (a score the Mac
    // finished) is copied, at most once a minute.
    OnAppEntersForeground {
      LofiScoreRuntime.shared.host.syncSoundsFolderIfDue(reason: .foreground)
    }

    // Leaving the screen with the sounds folder still copying (or files still coming
    // from iCloud): ask iOS for background time to finish it.
    OnAppEntersBackground {
      let host = LofiScoreRuntime.shared.host
      Task {
        if await host.wantsBackgroundSync() { LofiBackgroundImport.schedule() }
      }
    }

    AsyncFunction("setAtmosphereEnabled") { (enabled: Bool) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setAtmosphereEnabled(enabled)
      return await host.status().jsonObject()
    }

    // The atmosphere's level under the voice, in dB. null goes back to the default.
    AsyncFunction("setAtmosphereLevel") { (level: Double?) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setAtmosphereLevel(dB: level)
      return await host.status().jsonObject()
    }

    // How much is going on in the atmosphere, 0 to 1: how many of a scene's sounds play,
    // how far the quieter ones sit back, how much it lifts in the gaps between sentences.
    // null goes back to the default.
    AsyncFunction("setAtmosphereIntensity") { (intensity: Double?) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setAtmosphereIntensity(intensity)
      return await host.status().jsonObject()
    }

    // Short narration pauses where the atmosphere swells or hushes.
    AsyncFunction("setAtmospherePauses") { (enabled: Bool) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setAtmospherePausesEnabled(enabled)
      return await host.status().jsonObject()
    }

    // One-off sounds (a knock, a clap of thunder, the door or engine of a change of scene)
    // on their sentences. On by default.
    AsyncFunction("setAtmosphereOneShots") { (enabled: Bool) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setAtmosphereOneShotsEnabled(enabled)
      return await host.status().jsonObject()
    }

    // Stops one sound of the scene in the open book, or lets it play again.
    AsyncFunction("setSoundStopped") { (sound: String, stopped: Bool) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setSoundStopped(sound, stopped: stopped)
      return await host.status().jsonObject()
    }

    // The imported sounds' Atmosphere/CREDITS.md, or null.
    AsyncFunction("getAtmosphereCredits") { () async -> String? in
      await LofiScoreRuntime.shared.host.atmosphereCredits()
    }

    // The text of one small file below the linked sounds folder (for instance
    // "Podcasts/apple-podcasts.json"), or null when no folder is linked or the file is not
    // there, not downloaded yet or not text.
    AsyncFunction("readLinkedFolderFile") { (path: String) async -> String? in
      guard let data = await LofiScoreRuntime.shared.host.readLinkedFile(path) else { return nil }
      return String(data: data, encoding: .utf8)
    }

    // The same file, with why there is nothing when there is nothing: "found" (with `text`),
    // "notLinked", "folderGone", "missing", "notDownloaded" (iCloud was asked for it) or
    // "unreadable" (with `message`).
    AsyncFunction("readLinkedFolderFileStatus") { (path: String) async -> [String: Any] in
      switch await LofiScoreRuntime.shared.host.fetchLinkedFile(path) {
      case .found(let data):
        guard let text = String(data: data, encoding: .utf8) else {
          return ["status": "unreadable", "message": "The file is not text."]
        }
        return ["status": "found", "text": text]
      case .notLinked: return ["status": "notLinked"]
      case .folderGone: return ["status": "folderGone"]
      case .missing: return ["status": "missing"]
      case .notDownloaded: return ["status": "notDownloaded"]
      case .unreadable(let message): return ["status": "unreadable", "message": message]
      }
    }

    // Copies one big file below the linked folder (an episode the Mac prepared) to `to`, a file
    // address or path of the app's own. "copied" (with `bytes`), "waiting" (iCloud was asked for it
    // and it is not on the phone yet; asking again later finds it), "missing", "notLinked",
    // "folderGone" or "unreadable" (with `message`). After a copy iCloud's own download is given
    // back.
    AsyncFunction("copyLinkedFolderFile") { (path: String, to: String) async -> [String: Any] in
      let destination = URL(string: to).flatMap { $0.isFileURL ? $0 : nil } ?? URL(fileURLWithPath: to)
      switch await LinkedFolderCopy.copy(path, to: destination) {
      case .copied(let bytes): return ["status": "copied", "bytes": Double(bytes)]
      case .waiting: return ["status": "waiting"]
      case .missing: return ["status": "missing"]
      case .notLinked: return ["status": "notLinked"]
      case .folderGone: return ["status": "folderGone"]
      case .unreadable(let message): return ["status": "unreadable", "message": message]
      }
    }

    // Whose the linked folder is: "mine", "someoneElse" (someone shared it with this person
    // through iCloud Drive) or "notLinked" (none linked, or it cannot be opened).
    AsyncFunction("linkedFolderOwner") { () async -> String in
      await LofiScoreRuntime.shared.host.linkedFolderOwner()?.rawValue ?? "notLinked"
    }

    // Writes a small text file into the linked folder, replacing the one there: "written",
    // "notLinked", "folderGone" or "unwritable" (with `message`).
    AsyncFunction("writeLinkedFolderFile") { (path: String, text: String) async -> [String: Any] in
      switch await LofiScoreRuntime.shared.host.writeLinkedFile(path, data: Data(text.utf8)) {
      case .written: return ["status": "written"]
      case .notLinked: return ["status": "notLinked"]
      case .folderGone: return ["status": "folderGone"]
      case .unwritable(let message): return ["status": "unwritable", "message": message]
      }
    }

    AsyncFunction("removeImportedSounds") { () async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.removeImportedSounds()
      return await host.status().jsonObject()
    }

    // The sounds while reading on screen with the narration stopped.
    AsyncFunction("setFollowsReading") { (enabled: Bool) async -> [String: Any] in
      let host = LofiScoreRuntime.shared.host
      await host.setFollowsReading(enabled)
      return await host.status().jsonObject()
    }

    // The page now starts at the clip at `start` seconds into `relativeUrl` (the audio file),
    // as the app found it to keep the audio in step with the page. Another app's music goes on
    // while you read: the sounds would end it, because they play in the narrator's session.
    AsyncFunction("readerReached") { (bookUuid: String, relativeUrl: String, start: Double) async in
      let host = LofiScoreRuntime.shared.host
      guard !AVAudioSession.sharedInstance().isOtherAudioPlaying else {
        host.readerStopped()
        return
      }
      guard let clip = await AudiobookPlayerActor.shared.lofiClip(audioResource: relativeUrl, at: start) else { return }
      host.readerReached(bookID: bookUuid, clip: NarratorClip(clip))
    }

    // The sound check's stops in the open book, up to where the narration is now. Each one
    // names its audio the way the player does (`relativeUrl`), ready for seekTo. Throws a
    // readable reason when there is no track or nothing has been heard yet.
    AsyncFunction("getSoundCheckStops") { (count: Int) async throws -> [[String: Any]] in
      let stops = try await LofiScoreRuntime.shared.host.soundCheckStops(count: count)
      var found: [[String: Any]] = []
      for stop in stops {
        guard let clip = await LofiScoreRuntime.playerClip(audioPath: stop.audioPath, start: stop.start) else { continue }
        var object = stop.jsonObject()
        object["relativeUrl"] = clip.audioResource
        object["start"] = clip.start
        found.append(object)
      }
      if found.isEmpty && !stops.isEmpty {
        throw NSError(domain: "LofiScore", code: 1, userInfo: [
          NSLocalizedDescriptionKey: "The player could not find the book's audio for the sound check.",
        ])
      }
      return found
    }

    // The sound check is about to seek the narration to a stop that starts at this sentence:
    // the sounds treat it as a jump however near it is, so a stop played again starts afresh.
    AsyncFunction("soundCheckWillJump") { (globalIndex: Int) in
      LofiScoreRuntime.shared.host.soundCheckWillJump(toGlobalSentenceIndex: globalIndex)
    }

    // What plays now, for a sound check answer: each sound's level, recording, gain and
    // whether it is at the gain cap, plus the route and the levels in use. Null when the
    // sounds are not running.
    AsyncFunction("getSoundCheckReading") { () async -> [String: Any]? in
      await LofiScoreRuntime.shared.host.soundCheckReading()
    }

    // The reader left the book or the app: the sounds that follow the pages stop.
    AsyncFunction("readerStopped") {
      LofiScoreRuntime.shared.host.readerStopped()
    }
  }
}

/// The app's one atmosphere host, wired to the audiobook player once.
final class LofiScoreRuntime: @unchecked Sendable {
  static let shared = LofiScoreRuntime()

  /// The player's own clip for a sentence the book's media overlays place at `start` in
  /// `audioPath` (a path from the book's root). The player may name the file from another
  /// folder (the package's), so shorter tails of the path are tried too.
  static func playerClip(audioPath: String, start: Double) async -> LofiNarratorClip? {
    await LofiAtmosphereHost.resolveAudio(audioPath) { path in
      await AudiobookPlayerActor.shared.lofiClip(audioResource: path, at: start + 0.001)
    }
  }

  let host: LofiAtmosphereHost
  private let holds: LofiNarrationHoldRelay
  private let lock = NSLock()
  private var started = false

  private init() {
    let holds = LofiNarrationHoldRelay()
    let host = LofiAtmosphereHost.forApp(holdNarration: { holds.request(seconds: $0) })
    holds.attach(host)
    self.host = host
    self.holds = holds
  }

  func start() {
    let first: Bool = lock.withLock {
      defer { started = true }
      return !started
    }
    guard first else { return }
    host.start()
    let host = self.host
    let holds = self.holds
    Task {
      let player = AudiobookPlayerActor.shared
      await player.lofiObserve(
        track: { track in
          Self.tell(host, of: track)
        },
        playing: { isPlaying, clip in
          holds.narratorPlayingChanged(isPlaying)
          host.narratorPlayingChanged(isPlaying)
          if let clip {
            host.narratorClipStarted(NarratorClip(clip), audioTime: clip.playbackPosition)
          }
        },
        clip: { clip in
          host.narratorClipStarted(NarratorClip(clip))
        }
      )
      // In case a book was already loaded before the observers were in place.
      if let state = await player.lofiState() {
        Self.tell(host, of: state.track)
        if state.isPlaying {
          holds.narratorPlayingChanged(true)
          host.narratorPlayingChanged(true)
        }
        if let clip = state.clip {
          host.narratorClipStarted(NarratorClip(clip), audioTime: clip.playbackPosition)
        }
      }
    }
  }

  /// A title's audiobook and its read-aloud have one uuid, and only the read-aloud has a text.
  private static func tell(_ host: LofiAtmosphereHost, of track: LofiNarratorTrack) {
    let id = LofiAtmosphereHost.bookID(uuid: track.bookUuid, trackFile: track.fileURL)
    host.narratorLoadedBook(id: id, trackFile: track.fileURL)
  }
}

/// Passes the atmosphere's requests for a short narration hold to the audiobook player, and
/// the player's answers back. The host wants an answer at once, so the relay answers from
/// what the narrator last reported, and the player has the final say: a hold it refuses
/// comes back as `narrationHold(began: false)` with no `true` before it.
final class LofiNarrationHoldRelay: @unchecked Sendable {
  private let lock = NSLock()
  private var narratorPlaying = false
  private var pending = false
  private var host: LofiAtmosphereHost?

  func attach(_ host: LofiAtmosphereHost) {
    lock.withLock { self.host = host }
  }

  func narratorPlayingChanged(_ isPlaying: Bool) {
    lock.withLock { narratorPlaying = isPlaying }
  }

  func request(seconds: Double) -> Bool {
    let accepted: Bool = lock.withLock {
      guard narratorPlaying, !pending else { return false }
      pending = true
      return true
    }
    guard accepted else { return false }
    Task {
      let armed = await AudiobookPlayerActor.shared.lofiHoldAfterCurrentClip(seconds: seconds) { [self] event in
        switch event {
        case .began: report(began: true, over: false)
        case .ended, .dropped: report(began: false, over: true)
        }
      }
      if !armed { report(began: false, over: true) }
    }
    return true
  }

  private func report(began: Bool, over: Bool) {
    let host: LofiAtmosphereHost? = lock.withLock {
      if over { pending = false }
      return self.host
    }
    host?.narrationHold(began: began)
  }
}

extension NarratorClip {
  init(_ clip: LofiNarratorClip) {
    self.init(
      textResource: clip.textResource,
      fragmentId: clip.fragmentId,
      audioResource: clip.audioResource,
      start: clip.start,
      end: clip.end
    )
  }
}

/// The Files app's folder picker, for importing a sounds folder (from iCloud Drive, say).
@MainActor
final class LofiFolderPicker: NSObject, UIDocumentPickerDelegate {
  private static var current: LofiFolderPicker?
  private var continuation: CheckedContinuation<URL?, Never>?

  static func pick() async -> URL? {
    await withCheckedContinuation { continuation in
      let picker = LofiFolderPicker()
      picker.continuation = continuation
      current = picker
      let controller = UIDocumentPickerViewController(forOpeningContentTypes: [.folder], asCopy: false)
      controller.delegate = picker
      controller.allowsMultipleSelection = false
      guard let presenter = topViewController() else {
        picker.finish(nil)
        return
      }
      presenter.present(controller, animated: true)
    }
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    finish(urls.first)
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    finish(nil)
  }

  private func finish(_ url: URL?) {
    continuation?.resume(returning: url)
    continuation = nil
    Self.current = nil
  }

  private static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let windows = scenes.flatMap(\.windows)
    var controller = (windows.first { $0.isKeyWindow } ?? windows.first)?.rootViewController
    while let presented = controller?.presentedViewController, !presented.isBeingDismissed {
      controller = presented
    }
    return controller
  }
}
