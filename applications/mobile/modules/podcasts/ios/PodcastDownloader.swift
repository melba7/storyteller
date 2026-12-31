// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Downloads episodes with one background URLSession, so they carry on with the app closed.
// Closed has two meanings. Left, locked or ended by iOS while suspended: the session keeps
// going, and iOS may start the app in the background only to hand over the finished files,
// before any JavaScript runs; so the session is made at launch (PodcastsAppDelegateSubscriber)
// and each finished file is moved, hashed and filed here in Swift, with the index written
// before iOS is told the events are done. Swiped away in the app switcher: iOS stops the
// transfers and does not wake the app, so after a swipe-away the downloads continue the next
// time the app opens, because iOS stops them until then. They finish with an error that
// carries resume data, and DownloadRecovery decides to resume them, start again, or fail.
//
// The files and the index are PodcastDownloads' DownloadStore; the rules (what to do after
// a restart, after an error, how often to report progress) are plain values in that package.
//
// One kind of download uses a second, ordinary session: a download ahead that begins while the app
// is in the background (PodcastDownloader+Foreground.swift says why).

import Foundation
import PodcastDownloads
import PodcastFeed

final class PodcastDownloader: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
  static let shared = PodcastDownloader()

  /// The same identifier every launch, so iOS can hand a relaunched app its old downloads.
  static var identifier: String {
    (Bundle.main.bundleIdentifier ?? "storyteller-lofi") + ".podcastDownloads"
  }

  /// How long after launch to wait for iOS to hand over what finished while the app was
  /// closed, before downloads that lost their task are marked failed.
  private static let settleSeconds = 5.0

  let store: DownloadStore?
  let lock = NSLock()
  /// Held by `download` from its first check to its task, so asks come one at a time.
  private let askLock = NSLock()
  private let queue = OperationQueue()
  var session: URLSession?
  /// The second session, for downloads ahead that begin while the app is in the background.
  let ordinaryDownloads = OrdinaryDownloads()
  private var sink: ((String, [String: Any]) -> Void)?
  /// Episodes that have a task in either session.
  var active = Set<String>()
  /// Episodes a `download` call is setting up right now (between its checks and its task), or a
  /// restart of the task is (PodcastDownloader+Restart.swift).
  var starting = Set<String>()
  /// Keyed by task, not by its number, which is only unique within one session.
  private var throttles: [ObjectIdentifier: ProgressThrottle] = [:]
  /// Dropped connections used up per episode. Bytes that arrive give the retries back
  /// (`RetryBudget`), so a trip with many tunnels does not end the download.
  private var retries: [String: RetryBudget] = [:]
  /// The task last launched for each episode, in either session, so a removal can cancel exactly
  /// that one and not a task that a quick new download has made since. A report of any other
  /// task for the episode is from one that was replaced (`isReplaced`).
  var launched: [String: URLSessionTask] = [:]
  /// Ahead downloads stopped while the playing episode saves itself, with what resumes them
  /// (PodcastDownloader+Restart.swift). In memory only: after a kill their entries are queued
  /// and start again like any queued download.
  var parked: [String: ParkedDownload] = [:]
  /// Episodes the player is fetching as they play (PodcastStreamDownload), each with what stops
  /// that. The background session knows nothing about them, so this keeps clean-up and a second
  /// download from treating their entries as its own.
  private var playThrough: [String: @Sendable () -> Void] = [:]
  private var backgroundCompletion: (() -> Void)?

  private override init() {
    queue.maxConcurrentOperationCount = 1
    queue.name = "PodcastDownloader"
    var root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("Podcasts", isDirectory: true)
    do {
      store = try DownloadStore(root: root)
      // Episodes can be fetched again, so they stay out of the phone's backup.
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try? root.setResourceValues(values)
    } catch {
      NSLog("Podcasts: the downloads folder could not be opened: \(error)")
      store = nil
    }
    super.init()
  }

  /// Where events go: the module's `sendEvent`. Nothing is sent until the module is up.
  func setSink(_ sink: ((String, [String: Any]) -> Void)?) {
    lock.withLock { self.sink = sink }
  }

  // MARK: Starting

  /// Makes the session and takes stock of it. Called from the app delegate while the app
  /// launches, so a background relaunch gets its finished files without JavaScript. It also starts
  /// noting whether the app is in the background, which decides the session a download ahead uses.
  func start() {
    ordinaryDownloads.watchTheApp()
    let made: URLSession? = lock.withLock {
      guard session == nil, store != nil else { return nil }
      let config = URLSessionConfiguration.background(withIdentifier: Self.identifier)
      config.sessionSendsLaunchEvents = true
      config.isDiscretionary = false
      let made = URLSession(configuration: config, delegate: self, delegateQueue: queue)
      session = made
      return made
    }
    guard let made else { return }
    OrdinaryDownloads.removeOrphanedTempFiles()
    // An unfinished play-through download left by a kill is gone now, not 5 seconds from now: no
    // loader can be alive yet, and until it is gone a quick Play reads it as the listener's own
    // download and plays the episode as a plain stream (`settle` would only drop it later).
    if let store {
      let feeding = lock.withLock { Set(playThrough.keys) }
      let dropped = (try? store.dropUnfinishedPlayThrough(keeping: feeding)) ?? []
      for id in dropped { emitRemoved(id) }
    }
    // Only this session's tasks are listed: the ordinary session's die with the process.
    made.getAllTasks { [weak self] tasks in
      guard let self else { return }
      let live = tasks.filter { $0.state == .running || $0.state == .suspended }
      self.lock.withLock { self.active.formUnion(live.compactMap(\.taskDescription)) }
      DispatchQueue.global().asyncAfter(deadline: .now() + Self.settleSeconds) { self.settle() }
    }
  }

  /// Applies the restart rule: downloads that lost their task fail, queued ones start again.
  private func settle() {
    guard let store else { return }
    // A parked download has no task on purpose: it waits for the playing episode, and is not
    // started again here (that would make a second task when the look resumes it).
    let live = lock.withLock { active.union(playThrough.keys).union(parked.keys) }
    let before = store.entries()
    guard let restart = try? store.reconcile(liveEpisodeIds: live) else { return }
    for entry in before {
      guard let now = store.entry(for: entry.episodeId) else {
        // An unfinished play-through download left by a kill: it is gone, not "Stopped".
        if entry.playThrough { emitRemoved(entry.episodeId) }
        continue
      }
      if now.state != entry.state { emit(now) }
    }
    for entry in restart { begin(entry) }
    // What was queued before may have ended with the app closed, so the next one is due.
    announceEnd()
  }

  /// iOS woke the app for this session's events: keep the handler until they are all handled.
  func attach(identifier: String, completionHandler: @escaping () -> Void) {
    guard identifier == Self.identifier else { return completionHandler() }
    // Kept before the session can finish its events, so the handler is never missed.
    lock.withLock { backgroundCompletion = completionHandler }
    start()
  }

  // MARK: Asking

  /// `ahead` marks an automatic download of what is next in Up Next (PodcastDownloadAhead).
  func download(episodeId: String, url: String, type: String, automatic: Bool, ahead: Bool = false)
    throws
  {
    guard let store else { throw PodcastFetchError(message: "Downloads are not available.") }
    _ = try store.folder(for: episodeId)
    guard let given = URL(string: url), let scheme = given.scheme?.lowercased(),
      scheme == "http" || scheme == "https", given.host != nil
    else { throw PodcastFetchError(message: "This episode has no downloadable link.") }
    // One ask at a time: a tap on Download in the same moment as download-ahead takes the episode
    // waits until that ask has made its entry, so the tap's `clearAhead` below finds it and takes
    // the ahead mark off (else the ask that came second returned early and the mark stayed).
    askLock.lock()
    defer { askLock.unlock() }
    // A download the listener asks for is theirs, also when the app is already fetching this
    // episode ahead (or has fetched it): the mark comes off before any early return below, so the
    // file is kept when the episode leaves Up Next, and it is no longer automatic, so a restart of
    // it follows "Download only on Wi-Fi". A new entry made below starts unmarked.
    if !automatic { try store.clearAhead(episodeId: episodeId, andAutomatic: true) }
    // Whatever asks for this download but the list's own read-ahead makes a copy taken for the
    // list an ordinary download, so it is never given back (before the early returns below).
    if !ahead { try store.clearCopyForList(episodeId: episodeId) }
    // https is tried first. A feed that only serves http gets its original address back once,
    // if https can't connect or its certificate is refused (see `recover`).
    let address = given.upgradedToHTTPS
    let plain = scheme == "http" ? given.absoluteString : nil
    // The player is already fetching it as the episode plays.
    if lock.withLock({ playThrough[episodeId] != nil }) { return }
    // Two asks at once (a tap on Download while download-ahead takes the same episode) must
    // not both pass the checks below: that started two tasks, and the second install wiped
    // the folder the first had filled.
    guard lock.withLock({ starting.insert(episodeId).inserted }) else { return }
    defer { lock.withLock { _ = starting.remove(episodeId) } }
    if let existing = store.entry(for: episodeId) {
      if existing.state.isActive, lock.withLock({ active.contains(episodeId) }) { return }
      if case .downloaded = existing.state, store.localFile(for: episodeId) != nil { return }
    }
    start()
    lock.withLock {
      retries[episodeId] = nil
      parked[episodeId] = nil
    }
    let entry = DownloadEntry(
      episodeId: episodeId, url: address.absoluteString,
      fileExtension: DownloadFile.fileExtension(type: type, url: address), state: .queued,
      automatic: automatic, plainURL: plain, ahead: ahead)
    try store.put(entry)
    emit(entry)
    begin(entry)
  }

  /// Stops an unfinished download and forgets it. A finished one is left alone.
  func cancel(episodeId: String) throws {
    guard let entry = store?.entry(for: episodeId) else { return }
    if case .downloaded = entry.state { return }
    try remove(episodeId: episodeId)
  }

  /// Stops any task for the episode, in either session, and removes its folder, files and entry.
  /// The next episode of Up Next may start now: it looks and starts at most one download (see
  /// `announceEnd`), and what it takes back (`drop`) is gone by the next look.
  func remove(episodeId: String) throws {
    guard let store else { return }
    // A download the player is feeding stops too, and the player plays the plain address.
    let stopLoader = lock.withLock { playThrough[episodeId] }
    stopLoader?()
    _ = try store.delete(episodeId: episodeId)
    let own = lock.withLock { () -> URLSessionTask? in
      active.remove(episodeId)
      retries[episodeId] = nil
      parked[episodeId] = nil
      return launched.removeValue(forKey: episodeId)
    }
    own?.cancel()
    ordinaryDownloads.note(episodeId, running: false)
    // The sessions' own lists catch a task from an earlier run of the app. Their answer can come
    // late, after a quick new download has made a task of the same name: that one is kept.
    let sessions = [lock.withLock { self.session }, ordinaryDownloads.existingSession]
    for target in sessions.compactMap({ $0 }) {
      target.getAllTasks { [self] tasks in
        let listed = tasks.filter { $0.taskDescription == episodeId }
        let newer = lock.withLock { launched[episodeId] }.map { ObjectIdentifier($0) }
        let doomed = RemovalSweep.tasksToCancel(
          listed: listed.map { ObjectIdentifier($0) }, launchedSince: newer)
        for task in listed where doomed.contains(ObjectIdentifier(task)) { task.cancel() }
      }
    }
    emitRemoved(episodeId)
    PodcastTranscriber.shared.removed(episodeId)
    PodcastChapterSource.removePictures(of: episodeId)
    announceEnd()
  }

  func localFile(for episodeId: String) -> URL? { store?.localFile(for: episodeId) }

  // MARK: Play-through downloads

  /// The player started fetching this episode as it plays. `stop` is called when the listener
  /// removes or cancels the download meanwhile.
  func registerPlayThrough(_ episodeId: String, stop: @escaping @Sendable () -> Void) {
    lock.withLock { playThrough[episodeId] = stop }
    // The playing episode gets the whole line: ahead downloads that are moving wait for it.
    parkAheadDownloads(except: episodeId)
  }

  /// The player's fetch of this episode is over (filed, failed, stopped or given up). The next
  /// episode of Up Next may start now (PodcastDownloadAhead).
  func unregisterPlayThrough(_ episodeId: String) {
    lock.withLock { _ = playThrough.removeValue(forKey: episodeId) }
    announceEnd()
  }

  /// The player's "wants to play", from the main thread. Play pressed with the app in the
  /// background (the lock screen, AirPods, CarPlay) looks at once, so an ahead download that the
  /// background session holds is moved to the ordinary one (`moveHeldAheadToOrdinary`).
  func audioWantsToPlay(_ playing: Bool) {
    ordinaryDownloads.set(audioWantsToPlay: playing)
    if playing, ordinaryDownloads.appIsInBackground {
      Task { @MainActor in PodcastDownloadAhead.shared.look() }
    }
  }

  func isPlayThrough(_ episodeId: String) -> Bool {
    lock.withLock { playThrough[episodeId] != nil }
  }

  /// The session a new task for this download begins in. A download ahead that begins while the
  /// app is in the background with the podcast playing goes to the ordinary session, because the
  /// system holds anything the background session starts then until Wi-Fi and power, and the
  /// audio keeps the app running. Everything else goes to the background session, also in the
  /// background with nothing playing (a background refresh that queued an episode): the app is
  /// suspended soon then, and an ordinary task would die with it. Nil before the background
  /// session is made.
  func sessionForNewTask(_ entry: DownloadEntry) -> (session: URLSession, ordinary: Bool)? {
    guard let background = lock.withLock({ self.session }) else { return nil }
    guard entry.ahead, ordinaryDownloads.appIsInBackground, ordinaryDownloads.audioWantsToPlay
    else { return (background, false) }
    return (ordinaryDownloads.session(delegate: self, queue: queue), true)
  }

  /// Begins a task for the entry's address. Wi-Fi only is read now, per request.
  func begin(_ entry: DownloadEntry) {
    guard let address = URL(string: entry.url), let target = sessionForNewTask(entry) else {
      return fail(entry.episodeId, "This episode has no downloadable link.")
    }
    var request = URLRequest(url: address)
    // New episodes the app fetches by itself always wait for Wi-Fi. What is fetched ahead from Up
    // Next follows the listener's switch, like a download they ask for. Both sessions take these.
    let wifiOnly = NetworkPolicy.wifiOnly(
      automatic: entry.automatic, setting: DownloadSettings.wifiOnly, ahead: entry.ahead)
    request.allowsCellularAccess = !wifiOnly
    request.allowsExpensiveNetworkAccess = !wifiOnly
    // What is fetched ahead, unasked, also waits while Low Data Mode is on (the others do not).
    if entry.ahead { request.allowsConstrainedNetworkAccess = false }
    launch(
      target.session.downloadTask(with: request), for: entry.episodeId, ordinary: target.ordinary)
  }

  func launch(_ task: URLSessionDownloadTask, for episodeId: String, ordinary: Bool) {
    task.taskDescription = episodeId
    lock.withLock {
      active.insert(episodeId)
      launched[episodeId] = task
    }
    ordinaryDownloads.note(episodeId, running: ordinary)
    task.resume()
  }

  // MARK: Delegate

  func urlSession(
    _ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
    totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64
  ) {
    guard let id = downloadTask.taskDescription, let store else { return }
    let expected = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : nil
    let report = lock.withLock { () -> Bool in
      retries[id, default: RetryBudget()].wrote(totalBytesWritten)
      let key = ObjectIdentifier(downloadTask)
      var throttle = throttles[key] ?? ProgressThrottle()
      let report = throttle.shouldReport(bytes: totalBytesWritten, expected: expected, at: Date())
      throttles[key] = throttle
      return report
    }
    guard report else { return }
    let wasQueued = store.entry(for: id)?.state == .queued
    guard let entry = store.updateProgress(episodeId: id, bytes: totalBytesWritten, expected: expected)
    else { return }
    // The first reading is written to the index, so a restart sees a download that was moving.
    if wasQueued { try? store.put(entry) }
    emit(entry)
  }

  /// The temporary file is deleted when this method returns, so it is moved at once. Hashing
  /// and filing happen here too, and the index is written before iOS hears the events are done.
  func urlSession(
    _ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL
  ) {
    guard let id = downloadTask.taskDescription, let store else { return }
    // A task that a newer one replaced (a restart, or a retry or a new download made meanwhile):
    // only the newest counts, so the episode is never filed twice.
    if isReplaced(downloadTask, id) {
      try? FileManager.default.removeItem(at: location)
      return
    }
    let status = (downloadTask.response as? HTTPURLResponse)?.statusCode
    guard let entry = store.entry(for: id) else {
      // Cancelled or deleted while it finished.
      try? FileManager.default.removeItem(at: location)
      return
    }
    if let status, !(200..<300).contains(status) {
      return recover(id, DownloadFailure(httpStatus: status))
    }
    // A web page that came with a good status (an error or login page) is not the episode.
    let bytes = Int64((try? location.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 1)
    if DownloadFile.isNotAudio(mimeType: downloadTask.response?.mimeType, bytes: bytes) {
      try? FileManager.default.removeItem(at: location)
      return recover(id, DownloadFailure(notAudio: true))
    }
    do {
      let staged = try store.stage(location, episodeId: id)
      let done = try store.installStaged(staged, episodeId: id, fileExtension: entry.fileExtension)
      finished(id, task: downloadTask)
      emit(done)
      PodcastTranscriber.shared.downloaded(id)
      announceEnd()
    } catch DownloadError.noEntry {
      // Removed by the listener while the file was being filed: nothing is brought back.
      finished(id, task: downloadTask)
    } catch {
      let full = DownloadFailure.isDiskFull(error)
      recover(id, DownloadFailure(diskFull: full, attempts: DownloadRecovery.maxRetries))
    }
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    lock.withLock { _ = throttles.removeValue(forKey: ObjectIdentifier(task)) }
    guard let error, let id = task.taskDescription, let store else { return }
    // A task that a newer one replaced, or one stopped for the playing episode (parked), that
    // reports late, also with a real error from before it was stopped: its retry would make a
    // second task beside the newer one or the parked entry.
    if isReplaced(task, id) || lock.withLock({ parked[id] != nil }) { return }
    // Removed by the listener (their cancel is an error too): nothing left to keep.
    guard let entry = store.entry(for: id) else {
      return finished(id, task: task)
    }
    let attempts = lock.withLock { retries[id]?.attempts ?? 0 }
    let failure = DownloadFailure(error: error, response: task.response, attempts: attempts)
    // The cancelled automatic download the player replaced reports late, beside the new entry.
    if DownloadRecovery.ignoresCompletion(failure, playThrough: entry.playThrough) { return }
    recover(id, failure, resumeData: failure.hasResumeData ? (error as? URLError)?.downloadTaskResumeData : nil)
  }

  /// Every event for this session has been handled and the index is written.
  func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
    let handler = lock.withLock { () -> (() -> Void)? in
      defer { backgroundCompletion = nil }
      return backgroundCompletion
    }
    DispatchQueue.main.async { handler?() }
  }

  // MARK: Outcomes

  /// Does what DownloadRecovery says: carry on from the resume data, start again, or fail.
  private func recover(_ id: String, _ failure: DownloadFailure, resumeData: Data? = nil) {
    guard let store, let entry = store.entry(for: id) else { return }
    if DownloadRecovery.shouldFallBackToPlainHTTP(failure, plainURL: entry.plainURL) {
      var plain = entry
      plain.fallBackToPlainHTTP()
      plain.updatedAt = Date()
      try? store.put(plain)
      lock.withLock { retries[id] = nil }
      reactivate(plain)
      return begin(plain)
    }
    switch DownloadRecovery.decide(failure) {
    case .resume:
      count(retry: failure, id)
      // Resume data is used only in the kind of session the failed task ran in. A retry that now
      // belongs to the other (the app came back to the front, or went to the background) starts
      // again from the beginning, which is always safe.
      let wasOrdinary = ordinaryDownloads.contains(id)
      reactivate(entry)
      if let resumeData, let target = sessionForNewTask(entry), target.ordinary == wasOrdinary {
        launch(
          target.session.downloadTask(withResumeData: resumeData), for: id,
          ordinary: target.ordinary)
      } else {
        begin(entry)
      }
    case .restart:
      count(retry: failure, id)
      reactivate(entry)
      begin(entry)
    case .fail(let reason):
      fail(id, reason)
    }
  }

  /// A swipe-away's error can arrive after the restart rule already marked the download
  /// failed. It is moving again, so its row says so and its progress is counted.
  private func reactivate(_ entry: DownloadEntry) {
    guard !entry.state.isActive else { return }
    var moving = entry
    moving.state = .queued
    moving.updatedAt = Date()
    try? store?.put(moving)
    emit(moving)
  }

  /// A swipe-away is not the connection's fault, so it does not use up a retry.
  private func count(retry failure: DownloadFailure, _ id: String) {
    guard !failure.forceQuit else { return }
    lock.withLock { retries[id, default: RetryBudget()].failed() }
  }

  private func fail(_ id: String, _ reason: String) {
    finished(id, task: nil)
    if let entry = try? store?.markFailed(episodeId: id, reason: reason) { emit(entry) }
    announceEnd()
  }

  /// Whether a newer task has been launched for the episode since this one. A task of an earlier
  /// run of the app (none launched in this one) is not replaced.
  private func isReplaced(_ task: URLSessionTask, _ id: String) -> Bool {
    lock.withLock { launched[id].map { $0 !== task } ?? false }
  }

  private func finished(_ id: String, task: URLSessionTask?) {
    lock.withLock {
      active.remove(id)
      retries[id] = nil
      if let task { throttles[ObjectIdentifier(task)] = nil }
      // A late report of an older task does not drop the newer one.
      if task == nil || launched[id] === task { launched[id] = nil }
    }
    ordinaryDownloads.note(id, running: false)
  }

  func emit(_ entry: DownloadEntry) {
    let send = lock.withLock { sink }
    // Every kind of filing ends here: the cover is kept beside the file, without waiting for it.
    if case .downloaded = entry.state { PodcastCovers.shared.fileIfNeeded(entry.episodeId) }
    send?("onDownloadChange", DownloadJSON.object(entry))
  }

  func emitRemoved(_ id: String) {
    let send = lock.withLock { sink }
    send?("onDownloadChange", ["episodeId": id, "state": "none"])
  }
}
