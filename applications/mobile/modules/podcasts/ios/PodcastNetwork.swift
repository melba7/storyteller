// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
import Foundation
import Network
import PodcastDownloads

/// Whether the phone is on Wi-Fi right now (or any network that is not expensive, such as
/// Ethernet), by the same test the downloader uses to keep a download off mobile data, and whether
/// it may fetch episodes ahead on the network it has.
final class PodcastNetwork: @unchecked Sendable {
  static let shared = PodcastNetwork()

  private let lock = NSLock()
  private var path: NWPath?
  /// Notices the network coming back (Wi-Fi, or mobile data where that is allowed), so what waited
  /// for it is looked at again (PodcastDownloadAhead).
  private var watch = DownloadAhead.NetworkWatch()
  private let monitor = NWPathMonitor()
  private let queue = DispatchQueue(label: "PodcastNetwork")
  /// The connection state last told to the app, and the check that will tell the next one.
  private var heldConnection = true
  private var pendingConnection: DispatchWorkItem?
  private var connectionSink: (@Sendable (Bool) -> Void)?

  private init() {
    monitor.pathUpdateHandler = { [weak self] path in
      guard let self else { return }
      let (returned, first) = self.lock.withLock { () -> (Bool, Bool) in
        let first = self.path == nil
        self.path = path
        return (self.watch.reported(open: PodcastNetwork.fetchesAhead(on: path)), first)
      }
      if returned { Task { @MainActor in PodcastDownloadAhead.shared.changed() } }
      // The first report is the state at launch, not a flicker: it is told at once, so the app
      // opened underground does not show the shelves that need the network for two seconds.
      if first { self.commitConnection() } else { self.settleConnection() }
    }
    monitor.start(queue: queue)
  }

  /// Tells the app a change of connection only once it has held for two seconds, so a flapping
  /// signal in a tunnel does not flicker the screens. Each new path replaces the check waiting.
  private func settleConnection() {
    lock.withLock {
      pendingConnection?.cancel()
      pendingConnection = nil
      guard let path, (path.status == .satisfied) != heldConnection else { return }
      let item = DispatchWorkItem { [weak self] in self?.commitConnection() }
      pendingConnection = item
      queue.asyncAfter(deadline: .now() + 2, execute: item)
    }
  }

  private func commitConnection() {
    let told = lock.withLock { () -> (Bool, (@Sendable (Bool) -> Void)?)? in
      guard let path else { return nil }
      let now = path.status == .satisfied
      guard now != heldConnection else { return nil }
      heldConnection = now
      return (now, connectionSink)
    }
    if let told { told.1?(told.0) }
  }

  /// Where a settled change of connection goes (the module's "onConnectionChange" event).
  func setConnectionSink(_ sink: (@Sendable (Bool) -> Void)?) {
    lock.withLock { connectionSink = sink }
  }

  /// The connection state the app was last told: true until the network is known, and changed
  /// only by a change that held for two seconds.
  var settledConnection: Bool {
    lock.withLock { heldConnection }
  }

  /// Whether episodes may be fetched ahead on this path (DownloadAhead.mayFetch): on Wi-Fi, or on
  /// mobile data with "Download only on Wi-Fi" off, and not in Low Data Mode. The switch is read
  /// from UserDefaults, which any thread may do.
  private static func fetchesAhead(on path: NWPath) -> Bool {
    DownloadAhead.mayFetch(
      onWiFi: path.status == .satisfied && !path.isExpensive,
      hasConnection: path.status == .satisfied, wifiOnly: DownloadSettings.wifiOnly,
      lowData: path.isConstrained)
  }

  /// "Download only on Wi-Fi" changed. Whether episodes may be fetched ahead on the network the
  /// phone has changed with it, though the network did not, so the watch is told from the current
  /// path. Without this, turning the switch on while on mobile data left the watch thinking the
  /// network was still open, and reaching Wi-Fi next was not noticed as the network coming back.
  /// It never looks by itself: the caller of the switch looks at Up Next.
  func wifiOnlyChanged() {
    lock.withLock {
      guard let path else { return }
      _ = watch.reported(open: PodcastNetwork.fetchesAhead(on: path))
    }
  }

  /// Whether episodes may be fetched ahead now. False until the monitor has reported once, which it
  /// does within moments of starting.
  var mayFetchAhead: Bool {
    lock.withLock { path.map { PodcastNetwork.fetchesAhead(on: $0) } ?? false }
  }

  /// False until the monitor has reported once, which it does within moments of starting.
  var onWiFi: Bool {
    lock.withLock {
      guard let path else { return false }
      return path.status == .satisfied && !path.isExpensive
    }
  }

  /// Whether the phone has any network at all (mobile data counts). True until the monitor has
  /// reported once, so nothing is taken for offline before the network is known.
  var hasConnection: Bool {
    lock.withLock { path.map { $0.status == .satisfied } ?? true }
  }

  /// Whether prepared copies may be fetched now: on Wi-Fi and not in Low Data Mode. The first
  /// report of the path monitor is waited for, for one second at most, so a run right after the
  /// launch is not skipped.
  func allowsCopies() async -> Bool {
    for _ in 0..<10 {
      if lock.withLock({ path != nil }) { break }
      try? await Task.sleep(nanoseconds: 100_000_000)
    }
    return onWiFi && !isConstrained
  }

  /// Whether the network is in Low Data Mode (the listener turned it on for this Wi-Fi network or
  /// for mobile data, to save data). True until the monitor has reported once, so nothing that
  /// keeps out of Low Data Mode starts before the network is known.
  var isConstrained: Bool {
    lock.withLock { path?.isConstrained ?? true }
  }
}
