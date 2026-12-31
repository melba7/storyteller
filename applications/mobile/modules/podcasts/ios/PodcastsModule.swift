// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// It fetches a podcast feed and reads it with PodcastFeed (libraries/PodcastKit), and plays
// episodes with PodcastPlayer. The library of shows and episodes is kept by the app's
// JavaScript in its own SQLite file (podcasts/ and modules/podcasts/db.ts).

import ExpoModulesCore
import Foundation
import PodcastAds
import PodcastAdsOnDevice
import PodcastDownloads
import PodcastFeed
import PodcastPlayback

/// What the app asks the player to load.
struct PlaybackLoadOptions: Record {
  @Field var episodeId: String = ""
  @Field var url: String = ""
  @Field var title: String = ""
  @Field var showTitle: String = ""
  @Field var artworkUrl: String?
  @Field var savedPosition: Double = 0
  @Field var duration: Double?
  @Field var played: Bool = false
  @Field var autoplay: Bool = true
  @Field var audioType: String = ""
  @Field var showId: String?
  @Field var chaptersUrl: String?
  /// Play from the episode's own download as it arrives (Skip ads is on and it is not downloaded).
  @Field var playThroughDownload: Bool = false
  /// The feed's language, for the transcript of the download that plays.
  @Field var language: String?
  /// The episode's notes and the show's web page, for the sponsors the ad rules look for.
  @Field var notes: String?
  @Field var showLink: String?
  /// The listener chose the place to start from (Play from on a row, a bookmark, a search
  /// result), so an ad that holds it is played and not skipped.
  @Field var startChosen: Bool = false
}

/// An episode to put in Up Next.
struct UpNextItemOptions: Record {
  @Field var id: String = ""
  @Field var url: String = ""
  @Field var type: String = ""
  @Field var title: String = ""
  @Field var showTitle: String = ""
  @Field var artworkUrl: String?
  @Field var duration: Double?
  @Field var position: Double = 0
  @Field var showId: String?
  @Field var chaptersUrl: String?
  @Field var language: String?
  /// The episode's notes (4,000 characters at most) and the show's web page.
  @Field var notes: String?
  @Field var showLink: String?
}

public final class PodcastsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Podcasts")

    Events("onPlaybackState", "onPlaybackEnded", "onPlaybackError", "onDownloadChange",
      "onUpNextChange", "onPlaybackAdvanced", "onTranscriptChange", "onSleepTimerChange",
      "onAdsChange", "onAdSkipped", "onEndAdSkipped", "onAdUndone", "onAdAsk", "onChaptersChange",
      "onBookmarksPending", "onConnectionChange", "onShake")

    OnCreate {
      PodcastDownloader.shared.setSink { [weak self] name, body in self?.sendEvent(name, body) }
      PodcastDownloader.shared.start()
      PodcastTranscriber.shared.setSink { [weak self] name, body in self?.sendEvent(name, body) }
      PodcastTranscriber.shared.start()
      PodcastAdFinder.shared.setSink { [weak self] name, body in self?.sendEvent(name, body) }
      PodcastAdFinder.shared.start()
      BookStatsStore.shared.watchTheBook()
      PodcastNetwork.shared.setConnectionSink { [weak self] connected in
        self?.sendEvent("onConnectionChange", ["connected": connected])
      }
      Task { @MainActor [weak self] in
        PodcastPlayer.shared.sink = { name, body in self?.sendEvent(name, body) }
      }
    }

    // Downloads the feed at this address and reads it. Rejects with a message the listener
    // can read: a bad link, no connection, the server's status, a feed that is too big or
    // a page that is not a podcast feed. `known` is the mark of the copy the phone already
    // has; a feed that has not changed since answers ["unchanged": true] and nothing else.
    // The mark carries this build, so a new build reads every feed in full once.
    AsyncFunction("fetchFeed") { (url: String, known: String?) async throws -> [String: Any] in
      do {
        let build = PodcastFinderGuard.currentBuild
        let knownMark = FeedMark(kept: known, byBuild: build)
        switch try await PodcastFeedFetcher.download(url, known: knownMark) {
        case .unchanged:
          return ["unchanged": true]
        case .fresh(let data, let mark):
          let feed = try FeedParser.parse(data)
          var object = PodcastFeedJSON.object(feed)
          object["mark"] = mark.kept(byBuild: build)
          return object
        }
      } catch {
        throw NSError(domain: "Podcasts", code: 1, userInfo: [
          NSLocalizedDescriptionKey: error.localizedDescription,
        ])
      }
    }

    // MARK: Playing

    // Loads an episode and, unless told not to, starts it. It starts at the saved place unless
    // the episode was played or was nearly over.
    AsyncFunction("load") { (options: PlaybackLoadOptions) async throws in
      guard let url = URL(string: options.url), let scheme = url.scheme?.lowercased(),
        scheme == "http" || scheme == "https", url.host != nil
      else {
        throw PodcastFetchError(message: "This episode has no playable link.")
      }
      let episode = PodcastPlayer.Episode(
        id: options.episodeId, url: url, title: options.title, showTitle: options.showTitle,
        artworkUrl: options.artworkUrl, savedPosition: options.savedPosition,
        duration: options.duration, played: options.played, autoplay: options.autoplay,
        type: options.audioType, showId: options.showId, chaptersUrl: options.chaptersUrl,
        playThroughDownload: options.playThroughDownload, language: options.language,
        notes: options.notes, showLink: options.showLink, startChosen: options.startChosen)
      await MainActor.run { PodcastPlayer.shared.load(episode) }
    }

    // Opens an episode's download now, so Play does not wait for its file to be read (see
    // PodcastOpenAssets). The app asks for the one the mini player shows after a start.
    AsyncFunction("openAhead") { (episodeId: String) async in
      await MainActor.run { PodcastOpenAssets.shared.open(episodeId) }
    }
    AsyncFunction("play") { () async in await MainActor.run { PodcastPlayer.shared.play() } }
    AsyncFunction("pause") { () async in await MainActor.run { PodcastPlayer.shared.pause() } }
    AsyncFunction("togglePlayPause") { () async in
      await MainActor.run { PodcastPlayer.shared.togglePlayPause() }
    }
    AsyncFunction("seekTo") { (seconds: Double) async in
      await MainActor.run { PodcastPlayer.shared.seek(to: seconds) }
    }
    // Says where the player went: skipping forward in an ad leaves the ad, not 45 seconds ahead.
    AsyncFunction("skipBy") { (seconds: Double) async -> Double in
      await MainActor.run {
        PodcastPlayer.shared.skip(by: seconds)
        return PodcastPlayer.shared.place
      }
    }
    AsyncFunction("skipForward") { () async in
      let amount = Double(PlaybackSettingsStore.current.skipForward)
      await MainActor.run { PodcastPlayer.shared.skip(by: amount) }
    }
    AsyncFunction("skipBack") { () async in
      let amount = PlaybackSettingsStore.current.previousSeconds
      await MainActor.run { PodcastPlayer.shared.skip(by: -amount) }
    }

    // Sets the speed, rounded to 0.1 within 0.5 to 3.0, and returns the speed in use.
    AsyncFunction("setRate") { (rate: Double) async -> Double in
      await MainActor.run { PodcastPlayer.shared.setRate(rate) }
    }

    AsyncFunction("getPlaybackState") { () async -> [String: Any] in
      await MainActor.run { PodcastPlayer.shared.state() }
    }

    // MARK: Up Next

    AsyncFunction("listUpNext") { () async -> [[String: Any]] in
      await MainActor.run { PodcastPlayer.shared.upNextObjects() }
    }
    // Puts an episode at the top ("next") or the bottom ("last"). One already queued moves.
    AsyncFunction("addToUpNext") { (item: UpNextItemOptions, place: String) async throws in
      guard let place = QueuePlace(rawValue: place), !item.id.isEmpty else {
        throw PodcastFetchError(message: "This episode can't be added to Up Next.")
      }
      let queued = QueueItem(
        id: item.id, url: item.url, type: item.type, title: item.title,
        showTitle: item.showTitle, artworkUrl: item.artworkUrl, duration: item.duration,
        position: item.position, showId: item.showId, chaptersUrl: item.chaptersUrl,
        language: item.language, notes: item.notes, showLink: item.showLink)
      EpisodeShows.shared.remember(item.showId, name: item.showTitle, for: item.id)
      await MainActor.run { PodcastPlayer.shared.addToUpNext(queued, at: place) }
    }
    AsyncFunction("moveInUpNext") { (from: Int, to: Int) async in
      await MainActor.run { PodcastPlayer.shared.moveInUpNext(from: from, to: to) }
    }
    AsyncFunction("removeFromUpNext") { (id: String) async in
      await MainActor.run { PodcastPlayer.shared.removeFromUpNext(id) }
    }
    AsyncFunction("clearUpNext") { () async in
      await MainActor.run { PodcastPlayer.shared.clearUpNext() }
    }
    AsyncFunction("setUpNextPlace") { (ids: [String], position: Double) async in
      await MainActor.run { PodcastPlayer.shared.setUpNextPlace(ids, to: position) }
    }

    // MARK: Notifications

    // "granted", "denied" or "undetermined".
    AsyncFunction("notificationPermission") { () async -> String in
      await PodcastNotifier.shared.permission()
    }
    // Asks the listener (iOS shows its question the first time); returns whether it is allowed.
    AsyncFunction("requestNotificationPermission") { () async -> Bool in
      await PodcastNotifier.shared.requestPermission()
    }
    // Posts a notification now. Nothing happens without permission.
    AsyncFunction("postNotification") { (id: String, title: String, body: String) async throws in
      do {
        try await PodcastNotifier.shared.post(id: id, title: title, body: body)
      } catch {
        throw PodcastFetchError(message: error.localizedDescription)
      }
    }

    // MARK: Search

    // Words that mean nearly the same as each typed word (see PodcastRelatedWords).
    AsyncFunction("relatedWords") { (words: [String]) async -> [[String]] in
      PodcastRelatedWords.shared.neighbors(for: words)
    }

    // MARK: AirPlay

    // The system's AirPlay button, for the player (see AirPlayRouteView).
    View(AirPlayRouteView.self) {
      Prop("label") { (view: AirPlayRouteView, label: String) in view.setLabel(label) }
      Prop("light") { (view: AirPlayRouteView, light: Bool) in view.setLight(light) }
    }

    // MARK: Playback settings

    // The listener's playback settings (see PlaybackSettings). Saving returns what was kept.
    AsyncFunction("getPlaybackSettings") { () -> [String: Any] in
      PlaybackSettingsStore.current.values
    }
    AsyncFunction("setPlaybackSettings") { (values: [String: Any]) async -> [String: Any] in
      let kept = PlaybackSettingsStore.save(values)
      await MainActor.run { PodcastPlayer.shared.settingsChanged() }
      return kept.values
    }

    // MARK: Bookmarks

    // The bookmarks the headphones made while the app wasn't running, as a JSON list (see
    // PendingBookmarks). The app saves them, then asks to remove the ones it saved.
    AsyncFunction("readPendingBookmarks") { () async -> String in
      await MainActor.run { PodcastPlayer.readPendingBookmarks() }
    }
    AsyncFunction("removePendingBookmarks") { (ids: [String]) async throws in
      try await MainActor.run { try PodcastPlayer.removePendingBookmarks(ids: ids) }
    }

    // MARK: Sleep timer

    // A countdown in minutes (1 to 720), or until the end of the episode. Both replace any
    // timer. The state is "none", "countdown" (with `endsAt`, milliseconds) or "endOfEpisode".
    AsyncFunction("startSleepTimer") { (minutes: Double) async throws in
      let started = await MainActor.run { PodcastPlayer.shared.startSleep(minutes: minutes) }
      if !started { throw PodcastFetchError(message: "That is not a time the timer can use.") }
    }
    AsyncFunction("sleepUntilEndOfEpisode") { () async in
      await MainActor.run { PodcastPlayer.shared.sleepUntilEndOfEpisode() }
    }
    AsyncFunction("sleepUntilEndOfChapter") { () async throws in
      let started = await MainActor.run { PodcastPlayer.shared.sleepUntilEndOfChapter() }
      if !started { throw PodcastFetchError(message: "This episode has no chapter playing now.") }
    }
    AsyncFunction("extendSleepTimer") { () async in
      await MainActor.run { PodcastPlayer.shared.extendSleep() }
    }
    AsyncFunction("cancelSleepTimer") { () async in
      await MainActor.run { PodcastPlayer.shared.cancelSleep() }
    }
    AsyncFunction("getSleepTimer") { () async -> [String: Any] in
      await MainActor.run { PodcastPlayer.shared.sleepObject() }
    }

    // The book's own sleep timer, which the app keeps itself (lofi/sleepShake.ts): while it is
    // "running", and for a little while after it "ended", a shake is sent as `onShake`. "off" ends
    // the watch, and so does the end of a timer that found the book paused already.
    AsyncFunction("watchBookShakes") { [weak self] (timer: String) async in
      await MainActor.run { [weak self] in
        switch timer {
        case "running": ShakeWatcher.shared.watch(.book) { self?.sendEvent("onShake", [:]) }
        case "ended" where BookStatsStore.shared.playedJustNow:
          ShakeWatcher.shared.countdownEnded(.book)
        default: ShakeWatcher.shared.stop(.book)
        }
      }
    }

    // MARK: Chapters

    // The loaded episode's chapters (they are also sent with `onChaptersChange`), the previous
    // and next chapter buttons, and the switch that skips a chapter (`start` in seconds).
    AsyncFunction("getChapters") { () async -> [String: Any] in
      await MainActor.run { PodcastPlayer.shared.chaptersInfo() }
    }
    AsyncFunction("previousChapter") { () async in
      await MainActor.run { PodcastPlayer.shared.previousChapter() }
    }
    AsyncFunction("nextChapter") { () async in
      await MainActor.run { _ = PodcastPlayer.shared.nextChapter() }
    }
    AsyncFunction("setChapterSkipped") { (episodeId: String, start: Double, skipped: Bool) async in
      await MainActor.run {
        PodcastPlayer.shared.setChapterSkipped(episodeId: episodeId, start: start, skipped: skipped)
      }
    }

    // MARK: Downloading

    // Starts downloading an episode; carries on with the app closed. `type` is the feed's
    // audio type, used to name the file. `automatic` marks a new episode the app fetches by
    // itself: those always wait for Wi-Fi. `language` is the feed's, for the transcript.
    // `showId` is the episode's show, so the ads the phone knows for it are found in a download
    // that is checked before it is ever played. `chaptersUrl` is the feed's chapters file, which
    // is fetched along with it.
    AsyncFunction("download") {
      (episodeId: String, url: String, type: String, automatic: Bool, language: String?,
       showId: String?, artworkUrl: String?, chaptersUrl: String?) throws in
      if let showId, !showId.isEmpty { EpisodeShows.shared.remember(showId, for: episodeId) }
      PodcastCovers.shared.remember(artworkUrl, for: episodeId)
      PodcastChapterSource.fetchAhead(chaptersUrl)
      PodcastTranscriber.shared.noteLanguage(language, for: episodeId)
      do {
        try PodcastDownloader.shared.download(
          episodeId: episodeId, url: url, type: type, automatic: automatic)
      } catch {
        throw PodcastFetchError(message: error.localizedDescription)
      }
    }
    // Adds an audio file picked in the Files app: copies it in and installs it like a finished
    // download. Resolves with the episode's id, title, length, size and extension.
    AsyncFunction("importAudioFile") { (uri: String, fileName: String?) async throws -> [String: Any] in
      do {
        return try await PodcastDownloader.shared.importAudioFile(uri: uri, fileName: fileName)
      } catch let error as PodcastFetchError {
        throw error
      } catch {
        throw PodcastFetchError(message: error.localizedDescription)
      }
    }
    // Stops a download that is not finished and forgets it.
    // The look at Up Next that the removal starts must not fetch it again at once.
    AsyncFunction("cancelDownload") { (episodeId: String) async throws in
      await MainActor.run { PodcastDownloadAhead.shared.declined(episodeId) }
      try PodcastDownloader.shared.cancel(episodeId: episodeId)
    }
    // Removes a download: the audio, its side files and its entry. The app's own clean-up passes
    // `byListener` false, so the episode is still fetched ahead if it is put in Up Next again.
    AsyncFunction("deleteDownload") { (episodeId: String, byListener: Bool?) async throws in
      if byListener ?? true { await MainActor.run { PodcastDownloadAhead.shared.declined(episodeId) } }
      try PodcastDownloader.shared.remove(episodeId: episodeId)
    }
    AsyncFunction("listDownloads") { () -> [[String: Any]] in
      (PodcastDownloader.shared.store?.entries() ?? []).map(DownloadJSON.object)
    }
    // Looks at Up Next now and fetches the next episodes ahead where the rules allow it (one at a
    // time, on Wi-Fi, and on mobile data unless "Download only on Wi-Fi" is on). The app asks when
    // it comes to the front and in the background refresh. `held` are the episodes the Mac is
    // preparing a copy of: they are not fetched ahead. `copiesOnMobileData` is the listener's
    // switch "Take your Mac's copies on mobile data": with it on, an episode whose copy the Mac
    // already lists waits up to 3 minutes for it off Wi-Fi.
    AsyncFunction("lookAhead") { (held: [String], copiesOnMobileData: Bool) async in
      await MainActor.run {
        PodcastDownloadAhead.shared.look(
          held: Set(held), copiesOnMobileData: copiesOnMobileData)
      }
    }
    // Bytes taken by finished downloads.
    AsyncFunction("storageUsed") { () -> Double in
      Double(PodcastDownloader.shared.store?.storageUsed() ?? 0)
    }
    // The switch also decides whether episodes are fetched ahead on mobile data, so Up Next is
    // looked at again, and the network watch is told, so reaching Wi-Fi after turning it on over
    // mobile data is still noticed. A download that is already under way takes the new rule too:
    // it starts again.
    AsyncFunction("setWifiOnly") { (on: Bool) async in
      let was = DownloadSettings.wifiOnly
      DownloadSettings.wifiOnly = on
      PodcastNetwork.shared.wifiOnlyChanged()
      PodcastDownloader.shared.wifiOnlyChanged(from: was)
      await MainActor.run { PodcastDownloadAhead.shared.changed() }
    }
    AsyncFunction("getWifiOnly") { () -> Bool in DownloadSettings.wifiOnly }
    // Whether the phone has a connection, as the screens last heard it (the "onConnectionChange"
    // event follows a change that held for two seconds). True until the network is known.
    AsyncFunction("hasConnection") { () -> Bool in PodcastNetwork.shared.settledConnection }

    // MARK: Show settings

    // Saves the settings of every show the player must know with the screen locked (speed,
    // intro, outro, skip switches) as one JSON object keyed by show id.
    AsyncFunction("writeShowSettings") { (json: String) async throws in
      guard ShowSettingsStore.write(json: json) else {
        throw PodcastFetchError(message: "The show settings could not be saved.")
      }
      // The loaded show's sound choices may have changed.
      await MainActor.run { PodcastPlayer.shared.applyShowSound() }
    }

    // Seconds of audio that silence trimming has cut so far (for a stats screen).
    AsyncFunction("getTrimSavings") { () -> Double in TrimSavingsStore.seconds }

    // The listening stats, counted here so they count with the screen locked.
    AsyncFunction("getStats") { () -> [String: Any] in StatsStore.shared.object() }
    AsyncFunction("resetStats") { () in StatsStore.shared.reset() }
    // The same for books: the time in all, by day and by book.
    AsyncFunction("getBookStats") { () -> [String: Any] in BookStatsStore.shared.object() }
    AsyncFunction("resetBookStats") { () in BookStatsStore.shared.reset() }

    // "Previously" in a book, told by the phone's own model (see AppleBookRecap): why it can't
    // tell now, or nil, and the telling of a few parts, nil when the model would not read them.
    AsyncFunction("recapUnavailable") { () -> String? in AppleAds.unavailable()?.reason }
    AsyncFunction("retellBook") { (parts: [String], words: String) async throws -> String? in
      try await AppleBookRecap.retell(parts, after: words)
    }
    // "Ask anything" in a book, answered by the same model from passages up to the reader's place
    // (see AppleBookAnswer): nil when the model would not read them.
    AsyncFunction("askBook") {
      (question: String, passages: [String], whole: Bool, earlier: String) async throws -> String? in
      try await AppleBookAnswer.answer(question, from: passages, whole: whole, earlier: earlier)
    }

    // What the Home Screen widget shows (see ContinueCard).
    AsyncFunction("keepForWidget") { (item: WidgetItemRecord) async in
      await ContinueCard.shared.keep(item)
    }
    AsyncFunction("widgetLinks") { () async -> [String] in await ContinueCard.shared.links() }
    AsyncFunction("forgetForWidget") { (link: String) async in
      await ContinueCard.shared.forget(link)
    }
    // Comes back once no sheet is up any more (see OpenSheets).
    AsyncFunction("sheetsGone") { () async in await OpenSheets.gone() }

    // A copy of the skip log for the share sheet. Nothing is sent from here.
    AsyncFunction("exportSkipLog") { () -> String? in SkipLogFile.copyForSharing()?.absoluteString }

    // MARK: Transcripts

    // Every downloaded episode's transcript state, and one finished transcript as JSON.
    AsyncFunction("listTranscripts") { () -> [[String: Any]] in PodcastTranscriber.shared.all() }
    AsyncFunction("getTranscript") { (episodeId: String) -> String? in
      PodcastTranscriber.shared.transcriptJSON(episodeId)
    }
    // The lines of a transcript that is still being made, as JSON, or nil.
    AsyncFunction("getPartialTranscript") { (episodeId: String) -> String? in
      PodcastTranscriber.shared.partialJSON(episodeId)
    }
    // The words said in every finished transcript: hits with the episode, time and line.
    AsyncFunction("searchTranscripts") { (query: String) async -> [[String: Any]] in
      await PodcastTranscriber.shared.search(query)
    }
    // The episodes of one show whose transcript has the words, best match first.
    AsyncFunction("searchShowTranscripts") { (query: String, episodeIds: [String]) async -> [[String: Any]] in
      await PodcastTranscriber.shared.rankedSearch(query, episodeIds: episodeIds)
    }

    // MARK: Teaching

    // Keeps a file the Mac made (ad-model.json, ad-library.json, show-habits.json, ad-sounds.json,
    // ad-meaning.json, show-settings.json, ahead-ads.json or ad-cues.json) when its SHA-256 is right and it reads
    // as that file.
    // True when it was kept; the episodes are looked at again then.
    AsyncFunction("installTeachingFile") { (name: String, text: String, sha256: String) -> Bool in
      let kept = PodcastTeaching.shared.install(name: name, text: text, sha256: sha256)
      if kept { PodcastAdFinder.shared.teachingChanged() }
      return kept
    }
    // The same for the ad net and the ad reader: `file` is the address of a copy in the app's own
    // folders, which is moved into place when it is kept.
    AsyncFunction("installTeachingCopy") { (name: String, file: String, sha256: String) -> Bool in
      guard let address = URL(string: file), address.isFileURL else { return false }
      let kept = PodcastTeaching.shared.install(name: name, file: address, sha256: sha256)
      if kept { PodcastAdFinder.shared.teachingChanged() }
      return kept
    }
    // Which feed is which show, `{"<feed key>": "<show id>"}`, so the Mac's files name shows as
    // the app does.
    AsyncFunction("setTeachingShows") { (json: String) in
      if PodcastTeaching.shared.setShows(json: json) { PodcastAdFinder.shared.teachingChanged() }
    }
    // What the app knows of its episodes, `{"<episode id>": {"feed", "guid", "title"}}`, so the
    // Mac's marks of the night before (named by guid, or by feed and title) find their episode. A
    // new table makes the finder look at the episodes whose ads are final once more.
    AsyncFunction("setAheadEpisodes") { (json: String) in
      if PodcastTeaching.shared.setAheadEpisodes(json: json) { PodcastAdFinder.shared.lookAhead() }
    }
    // The Mac's map of an episode (see PodcastEpisodeMaps.swift). `episodeMapWanted` answers the
    // file the app should read from the linked folder (`maps/<name>.json`, below `Podcasts/`), or
    // nil when there is none to fetch; a map that is on the phone already is used for the episode
    // then. `installEpisodeMap` keeps the file's text; true when it was the episode's map.
    AsyncFunction("episodeMapWanted") { (episodeId: String) -> String? in
      let path = PodcastEpisodeMaps.shared.wanted(episode: episodeId)
      if path == nil { PodcastAdFinder.shared.mapArrived(episodeId, fresh: false) }
      return path
    }
    AsyncFunction("installEpisodeMap") { (episodeId: String, text: String) -> Bool in
      let kept = PodcastEpisodeMaps.shared.install(episode: episodeId, text: text)
      if kept { PodcastAdFinder.shared.mapArrived(episodeId, fresh: true) }
      return kept
    }
    // Prepared copies (see PodcastPrepared.swift). `preparedPlan` takes the candidates as JSON text
    // (`[{"id", "listPlace", "started", "showId"}]`) and answers `{"take": [...], "giveBack": [...]}`
    // as JSON text. `installPreparedCopy` answers "installed" or why not in one word.
    AsyncFunction("preparedPlan") { (candidates: String) async -> String in
      await PodcastPrepared.plan(json: candidates)
    }
    AsyncFunction("installPreparedCopy") {
      (episodeId: String, uri: String, address: String, forListOnly: Bool) async -> String in
      await PodcastPrepared.install(
        episodeId: episodeId, uri: uri, address: address, forListOnly: forListOnly)
    }
    AsyncFunction("giveBackPreparedCopy") { (episodeId: String) async -> Bool in
      await PodcastPrepared.giveBack(episodeId: episodeId)
    }
    // Whether prepared copies may be fetched now: on Wi-Fi (the test the automatic downloads use)
    // and not in Low Data Mode. Waits up to a second for the first report of the network.
    AsyncFunction("isOnWiFi") { () async -> Bool in await PodcastNetwork.shared.allowsCopies() }

    // What was taught: the installed files, the model's numbers and how many ads and sounds.
    AsyncFunction("getTeachingState") { () -> String in PodcastTeaching.shared.stateJSON() }

    // MARK: Ads

    // Where every transcribed episode's ad finding is, and one episode's saved ads as JSON.
    AsyncFunction("listAds") { () -> [[String: Any]] in PodcastAdFinder.shared.all() }
    AsyncFunction("getAds") { (episodeId: String) -> String? in
      PodcastAdFinder.shared.adsJSON(episodeId)
    }

    // The four switches: ads, the hosts' own plugs and promos are on until turned off, credits
    // are off until turned on.
    AsyncFunction("getAdSkipSettings") { () -> [String: Bool] in
      let settings = AdSkipDefaults.settings
      return [
        "skipAds": settings.skipAds, "skipOwnPlugs": settings.skipOwnPlugs,
        "skipPromos": settings.skipPromos, "skipCredits": settings.skipCredits,
      ]
    }
    AsyncFunction("setAdSkipSettings") {
      (skipAds: Bool, skipOwnPlugs: Bool, skipPromos: Bool, skipCredits: Bool) async in
      AdSkipDefaults.settings = AdSkipSettings(
        skipAds: skipAds, skipOwnPlugs: skipOwnPlugs, skipPromos: skipPromos,
        skipCredits: skipCredits)
      await MainActor.run { PodcastPlayer.shared.adSkipping.refresh() }
    }
    // Whether a skip on the locked phone is told by a quiet notification with Undo.
    AsyncFunction("getSkipNotice") { () -> Bool in PodcastSkipNotice.isOn }
    AsyncFunction("setSkipNotice") { (on: Bool) in PodcastSkipNotice.isOn = on }
    // The Skip ad button: moves the playhead past the ad it is in, or 30 seconds ahead. Returns
    // where it went and whether an ad was known there, or null when nothing is loaded.
    AsyncFunction("skipAdNow") { () async -> [String: Any]? in
      await MainActor.run { () -> [String: Any]? in
        guard let result = PodcastPlayer.shared.adSkipping.skipAdNow() else { return nil }
        return ["to": result.to, "known": result.known]
      }
    }
    // What the player noticed about ads for the Mac, as JSON lines ("" when none); the app saves
    // them to the linked folder and then removes the first `count` lines it saved, at most those
    // written at `upToAt` (milliseconds) or earlier, so a note made since stays.
    AsyncFunction("readPendingAdNotes") { () async -> String in
      await PodcastAdNotes.shared.readPending()
    }
    AsyncFunction("removePendingAdNotes") { (count: Int, upToAt: Double) async in
      await PodcastAdNotes.shared.removePending(count, upToAt: upToAt)
    }
    // The count of skips, undos, trims and misses for each show, as JSON text.
    AsyncFunction("getAdTally") { () async -> String in
      await PodcastAdNotes.shared.tallyJSON()
    }
    // The skip log and the ad finder's diary as "Send skip log" shares them, or null.
    AsyncFunction("readSkipLogText") { () async -> String? in
      await SkipLogFile.readText()
    }
    // Takes back the skip that was just made: back to the ad's start, playing, and the skip is
    // recorded as wrong. False when it is too late.
    AsyncFunction("undoAdSkip") { () async -> Bool in
      await MainActor.run { PodcastPlayer.shared.adSkipping.undoFromNote() }
    }
    // The same for the ad the episode before ended with (`onEndAdSkipped`): back to that episode,
    // at the ad's start, and the one that had started goes back to the top of Up Next.
    AsyncFunction("undoEndAdSkip") { () async -> Bool in
      await MainActor.run {
        PodcastPlayer.shared.adSkipping.undoEnd(within: SkipNotice.seconds + EndSkip.noteSeconds)
      }
    }
    // The answer to a question the phone asked with `onAdAsk` (the question starts at `start`
    // seconds; the number arrives as a Double): yes skips the stretch like any skip, no says it
    // is not an ad. False when no open question starts there.
    AsyncFunction("answerAdQuestion") {
      (episodeId: String, start: Double, isAd: Bool) async -> Bool in
      await MainActor.run {
        PodcastPlayer.shared.adSkipping.answerQuestion(
          episodeId: episodeId, start: start, isAd: isAd)
      }
    }

    // The main colour of a picture as "#rrggbb", or null when it can't be read.
    AsyncFunction("artworkColor") { (address: String) async -> String? in
      guard let url = URL(string: address) else { return nil }
      return await artworkColor(url)
    }

    // The main colour of a cover (CoverMainColor.swift) as lightness, chroma and hue, or null.
    AsyncFunction("coverMainColor") { (address: String) async -> [Double]? in
      guard let url = URL(string: address) else { return nil }
      return await CoverMainColor.measure(url)
    }
  }
}
