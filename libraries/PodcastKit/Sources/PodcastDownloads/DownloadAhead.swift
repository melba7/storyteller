// LOFI-FORK: downloading what is next in Up Next ahead of time (see FORK.md).
//
// The listener presses Play on the way out, so the episode that plays is saved whole first (the
// player's own download, PodcastStreamDownload), then the next two episodes of Up Next, one at a
// time and in order. These are the rules for which episodes in Up Next the app fetches by itself,
// as a new episode's automatic download, and which of those fetches it takes back. The phone
// fetches wherever it may (`mayFetch`): on Wi-Fi, and on mobile data too unless "Download only on
// Wi-Fi" is on, but never in Low Data Mode, and whether or not "Skip ads" is on. Plain values; the
// player reads the queue, the index and the network and acts on the answer (PodcastDownloadAhead).
import Foundation

public enum DownloadAhead {
  /// Only the first this many places of Up Next are fetched ahead. They are about 50 to 100 MB each.
  public static let count = 2

  /// How long an episode whose copy the Mac already lists is left to that copy, off Wi-Fi, before
  /// it is fetched as it is (see `CopyWaits`).
  public static let copyWaitLimit: TimeInterval = 180

  /// Off Wi-Fi the phone takes the Mac's copies for the first this many places of Up Next only.
  public static let copyPlaces = 3

  /// One episode in Up Next.
  public struct Item: Sendable, Equatable {
    public var id: String
    /// The episode's audio address.
    public var url: String

    public init(id: String, url: String) {
      self.id = id
      self.url = url
    }
  }

  /// What to do now, as episode ids.
  public struct Plan: Sendable, Equatable {
    /// The episode to download ahead now: none, or one, because they are fetched one at a time.
    public var start: [String]
    /// Ahead downloads of the episode that is playing now: it is the listener's from here on, so
    /// the mark comes off and the ordinary rules for a played download apply.
    public var adopt: [String]
    /// Ahead downloads whose episode is no longer in Up Next and was never started: they are
    /// deleted, or cancelled while they are still moving.
    public var drop: [String]

    public init(start: [String] = [], adopt: [String] = [], drop: [String] = []) {
      self.start = start
      self.adopt = adopt
      self.drop = drop
    }
  }

  /// Whether the phone may fetch an episode by itself now: not in Low Data Mode (`lowData`: the
  /// listener asked the phone to use less data, and an episode is 50 to 100 MB), and either on
  /// Wi-Fi or, with "Download only on Wi-Fi" off, on any network at all (mobile data).
  public static func mayFetch(onWiFi: Bool, hasConnection: Bool, wifiOnly: Bool, lowData: Bool)
    -> Bool
  {
    !lowData && (onWiFi || (!wifiOnly && hasConnection))
  }

  /// The plan for this moment. `upNext` is the queue after the playing episode, in order.
  /// `started` is every episode this run of the app has already started ahead. Nothing starts
  /// unless the phone `mayFetch`, the Mac's files are read (`copiesRead`: until then it is not
  /// known which episodes have a listed copy to wait for) and the chain is free
  /// (`chainIsBlocked`: the episode that plays is still being saved, an ahead download failed for
  /// lack of room, or any episode of Up Next is already queued or moving, so they come one at a
  /// time). The other two things still happen, so a switch of network never leaves files behind.
  ///
  /// One episode starts at most. Up Next is walked from the top (the playing episode is passed
  /// over) and only its first `count` places are looked at. An episode takes a place when it can
  /// be fetched and is not in `held`. Then, for each place: a finished download of any kind (the
  /// listener's own too) is done, so on to the next; a failed one keeps its place and is not tried
  /// again by this rule (the listener can tap it), so a run of failures never works through the
  /// queue; an episode in `started` that has no download (the listener deleted it) is never
  /// started again and keeps its place, so the third in line is not fetched in its stead; an
  /// episode in `waiting` (it waits for a copy the Mac already lists, `CopyWaits`) keeps its place
  /// and is not started, and the walk goes on to the next place; any other episode starts. An
  /// episode in `held` with no download is one the Mac is preparing a copy of and the phone waits
  /// for: it takes no place, so the next in line is fetched instead. One that does have a download
  /// keeps its place like any other. An episode in `parked` (`parks`) had its download stopped so
  /// the playing episode could have the line; it is the first to start again, from where it
  /// stopped, once the chain is free.
  public static func plan(
    upNext: [Item], playingId: String?, entries: [DownloadEntry], started: Set<String>,
    mayFetch: Bool, playingBusy: Bool, phoneFull: Bool, held: Set<String> = [],
    waiting: Set<String> = [], copiesRead: Bool = true, onWiFi: Bool = true, wifiOnly: Bool = false,
    parked: Set<String> = []
  ) -> Plan {
    let queued = Set(upNext.map(\.id))
    let marked = entries.filter(\.ahead)
    var plan = Plan()
    plan.adopt = marked.filter { $0.episodeId == playingId }.map(\.episodeId)
    plan.drop = marked.filter { $0.episodeId != playingId && !queued.contains($0.episodeId) }
      .map(\.episodeId)
    guard mayFetch, copiesRead,
      !chainIsBlocked(
        upNext: upNext, playingId: playingId, entries: entries, playingBusy: playingBusy,
        phoneFull: phoneFull, onWiFi: onWiFi, wifiOnly: wifiOnly, parked: parked)
    else { return plan }

    let have = Set(entries.map(\.episodeId))
    var seen = Set<String>()
    var places = 0
    for item in upNext where places < count {
      guard item.id != playingId, canFetch(item), seen.insert(item.id).inserted else { continue }
      if parked.contains(item.id) {
        plan.start = [item.id]
        return plan
      }
      if have.contains(item.id) {
        places += 1
        continue
      }
      if held.contains(item.id) { continue }
      places += 1
      if waiting.contains(item.id) || started.contains(item.id) { continue }
      plan.start = [item.id]
      return plan
    }
    return plan
  }

  /// Whether something already stops the next episode from starting, apart from the network:
  /// the episode that plays is still being saved (`playingBusy`), an ahead download failed for
  /// lack of room (`phoneFull`), or any episode in Up Next other than the playing one has a
  /// download that is queued or moving, of any kind, so the episodes come one at a time. A download
  /// that waits for Wi-Fi while the phone is off it (a new episode's automatic download, or any
  /// with "Download only on Wi-Fi" on, `wifiOnly`) moves no bytes, so it does not hold the others
  /// up for the whole trip. One that is `parked` has no task, so it holds nothing up either.
  public static func chainIsBlocked(
    upNext: [Item], playingId: String?, entries: [DownloadEntry], playingBusy: Bool,
    phoneFull: Bool, onWiFi: Bool = true, wifiOnly: Bool = false, parked: Set<String> = []
  ) -> Bool {
    if playingBusy || phoneFull { return true }
    let queued = Set(upNext.map(\.id))
    return entries.contains {
      $0.state.isActive && $0.episodeId != playingId && queued.contains($0.episodeId)
        && !parked.contains($0.episodeId)
        && (onWiFi
          || !NetworkPolicy.wifiOnly(automatic: $0.automatic, setting: wifiOnly, ahead: $0.ahead))
    }
  }

  /// Whether an ahead download is to be stopped (parked) because the playing episode has started
  /// to save itself (its own download, the play-through): an ahead download of another episode
  /// that is queued or moving. Its entry stays queued and the transfer is cancelled with its resume
  /// data kept; it starts again from there when the play-through ends (`plan`'s `parked`). So the
  /// episode in the listener's ears gets the whole line, and the next ones come after it.
  public static func parks(_ entry: DownloadEntry, playingId: String) -> Bool {
    entry.ahead && entry.state.isActive && entry.episodeId != playingId
  }

  /// Whether an ahead download that waits in the background session should be moved to the
  /// ordinary one now. A download ahead that began while the app was in the background with
  /// nothing playing went to the background session, which iOS may hold until the phone is on
  /// Wi-Fi and power. Once the podcast plays with the app still in the background, the audio keeps
  /// the app running and the ordinary session has no such wait, so one that has not received a byte
  /// yet (still queued) is cancelled and begun again there. One that is moving, one in front or one
  /// already in the ordinary session stays where it is.
  public static func movesToOrdinarySession(
    _ entry: DownloadEntry, appInBackground: Bool, audioPlaying: Bool, inOrdinarySession: Bool
  ) -> Bool {
    entry.ahead && entry.state == .queued && appInBackground && audioPlaying && !inOrdinarySession
  }

  /// Notices when the network turns into one where episodes may be fetched ahead (`mayFetch`,
  /// which the caller works out: Wi-Fi, or mobile data with "Download only on Wi-Fi" off, and not
  /// in Low Data Mode). An episode queued while the phone could fetch nothing waits for that, and
  /// nothing else would tell the player that it came. The network counts as closed until the
  /// first report, as it does for `plan`, so an app that opens with the network up looks.
  public struct NetworkWatch: Sendable, Equatable {
    private var open = false

    public init() {}

    /// Feed this every report of the network, with whether episodes may be fetched on it. True
    /// when this one opens it, so Up Next is to be looked at again; false when it is the same
    /// network once more or one that fetches nothing.
    public mutating func reported(open now: Bool) -> Bool {
      defer { open = now }
      return now && !open
    }
  }

  // MARK: Leaving a listed copy to the Mac

  /// Whether an episode that waits for the Mac's copy still does, `now`, when it was first seen
  /// waiting at `firstSeen`: for `copyWaitLimit` seconds, and not at all when the clock was put
  /// back, so the wait can never be longer than that.
  public static func waitsForCopy(firstSeen: Date, now: Date) -> Bool {
    let elapsed = now.timeIntervalSince(firstSeen)
    return elapsed >= 0 && elapsed < copyWaitLimit
  }

  /// The episodes of Up Next that the phone is to leave to the Mac's copy now (off Wi-Fi, with
  /// "Take your Mac's copies on mobile data" on): of the first `copyPlaces` places, those with no
  /// download of any kind whose copy the Mac already lists (`listed`, asked for these only). A
  /// place is counted as `plan` counts it, so what cannot be fetched takes none. The caller asks
  /// this off Wi-Fi only; on Wi-Fi nothing waits.
  public static func copyCandidates(
    upNext: [Item], playingId: String?, entries: [DownloadEntry], listed: (String) -> Bool
  ) -> Set<String> {
    let have = Set(entries.map(\.episodeId))
    var seen = Set<String>()
    var found = Set<String>()
    for item in upNext where seen.count < copyPlaces {
      guard item.id != playingId, canFetch(item), seen.insert(item.id).inserted else { continue }
      if !have.contains(item.id), listed(item.id) { found.insert(item.id) }
    }
    return found
  }

  /// When each episode was first seen waiting for the Mac's copy in this run of the app, counted
  /// from the first look made while nothing blocks the chain (see `chainIsBlocked`), so an episode
  /// gets its three minutes once it is its turn and not while the playing episode, or the episode
  /// before it, is still being saved. The first sight is kept for the run, so a wait is at most
  /// `copyWaitLimit` seconds in all, and an episode that has waited its time is fetched as it is.
  public struct CopyWaits: Sendable, Equatable {
    private var firstSeen: [String: Date] = [:]

    public init() {}

    /// What a look at `candidates` (`copyCandidates`) finds at `now`: those that still wait, and
    /// when the first of those waits ends (nil when none does), so the app can look again then.
    public struct Answer: Sendable, Equatable {
      public var waiting: Set<String>
      public var endsAt: Date?
    }

    /// With `blocked` (the chain is blocked), an episode whose clock has not started still waits
    /// but its clock does not start yet; one whose clock is running keeps running.
    public mutating func look(candidates: Set<String>, now: Date, blocked: Bool = false) -> Answer {
      var waiting = Set<String>()
      var endsAt: Date?
      for id in candidates {
        guard let first = firstSeen[id] ?? (blocked ? nil : now) else {
          waiting.insert(id)
          continue
        }
        firstSeen[id] = first
        guard DownloadAhead.waitsForCopy(firstSeen: first, now: now) else { continue }
        waiting.insert(id)
        let ends = first.addingTimeInterval(DownloadAhead.copyWaitLimit)
        if endsAt.map({ ends < $0 }) ?? true { endsAt = ends }
      }
      return Answer(waiting: waiting, endsAt: endsAt)
    }
  }

  /// Whether an ahead download failed because the phone had no room. The player remembers it
  /// for the rest of the run and passes it to `plan` as `phoneFull`.
  public static func phoneIsFull(in entries: [DownloadEntry]) -> Bool {
    entries.contains { entry in
      entry.ahead && entry.state == .failed(reason: DownloadRecovery.phoneFullReason)
    }
  }

  /// Not an added file or a preview, a usable folder name, and a web address.
  private static func canFetch(_ item: Item) -> Bool {
    guard DownloadFile.isSafeEpisodeId(item.id), !item.id.hasPrefix(AudioImport.idPrefix),
      let url = URL(string: item.url), let scheme = url.scheme?.lowercased(),
      scheme == "http" || scheme == "https", let host = url.host, !host.isEmpty
    else { return false }
    return true
  }
}
