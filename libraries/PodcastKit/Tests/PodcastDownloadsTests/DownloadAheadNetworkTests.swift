import XCTest

@testable import PodcastDownloads

/// Where the phone may fetch an episode ahead, and noticing when the network turns into one.
final class DownloadAheadNetworkTests: XCTestCase {
  private func item(_ id: String) -> DownloadAhead.Item {
    DownloadAhead.Item(id: id, url: "https://cdn.example.com/\(id).mp3")
  }

  private func plan(_ upNext: [DownloadAhead.Item], mayFetch: Bool) -> DownloadAhead.Plan {
    DownloadAhead.plan(
      upNext: upNext, playingId: "now", entries: [], started: [], mayFetch: mayFetch,
      playingBusy: false, phoneFull: false)
  }

  private let four = ["a", "b", "c", "d"]

  // MARK: Where the phone may fetch

  func testWiFiAlwaysFetchesExceptInLowDataMode() {
    for wifiOnly in [false, true] {
      XCTAssertTrue(
        DownloadAhead.mayFetch(
          onWiFi: true, hasConnection: true, wifiOnly: wifiOnly, lowData: false))
      XCTAssertFalse(
        DownloadAhead.mayFetch(onWiFi: true, hasConnection: true, wifiOnly: wifiOnly, lowData: true))
    }
  }

  func testMobileDataFetchesUnlessDownloadOnlyOnWiFiIsOn() {
    XCTAssertTrue(
      DownloadAhead.mayFetch(onWiFi: false, hasConnection: true, wifiOnly: false, lowData: false))
    XCTAssertFalse(
      DownloadAhead.mayFetch(onWiFi: false, hasConnection: true, wifiOnly: true, lowData: false))
  }

  func testMobileDataInLowDataModeFetchesNothing() {
    XCTAssertFalse(
      DownloadAhead.mayFetch(onWiFi: false, hasConnection: true, wifiOnly: false, lowData: true))
  }

  func testNoNetworkFetchesNothing() {
    XCTAssertFalse(
      DownloadAhead.mayFetch(onWiFi: false, hasConnection: false, wifiOnly: false, lowData: false))
  }

  // MARK: When the network comes back

  func testAnEpisodeQueuedWithoutANetworkStartsOnceItReturns() {
    var watch = DownloadAhead.NetworkWatch()
    let queued = four.map { item($0) }
    // Queued on the way home: the look at Up Next finds nothing it may start.
    XCTAssertFalse(watch.reported(open: false))
    XCTAssertEqual(plan(queued, mayFetch: false).start, [])
    // The network is back: the report says to look, and the look starts the first one.
    XCTAssertTrue(watch.reported(open: true))
    XCTAssertEqual(plan(queued, mayFetch: true).start, ["a"])
  }

  func testTheLookHappensOnceWhenTheNetworkReturnsNotOnEveryReport() {
    var watch = DownloadAhead.NetworkWatch()
    XCTAssertTrue(watch.reported(open: true))
    // The same network reported again (the phone does this when anything about it changes).
    XCTAssertFalse(watch.reported(open: true))
    XCTAssertFalse(watch.reported(open: true))
    // Gone and back: once more.
    XCTAssertFalse(watch.reported(open: false))
    XCTAssertTrue(watch.reported(open: true))
  }

  func testNothingIsLookedAtWhileTheNetworkStaysOneThatFetchesNothing() {
    var watch = DownloadAhead.NetworkWatch()
    XCTAssertFalse(watch.reported(open: false))
    XCTAssertFalse(watch.reported(open: false))
    XCTAssertFalse(watch.reported(open: false))
  }

  func testMobileDataReturningCountsAsTheNetworkComingBack() {
    var watch = DownloadAhead.NetworkWatch()
    func report(onWiFi: Bool, hasConnection: Bool, wifiOnly: Bool = false, lowData: Bool = false)
      -> Bool
    {
      watch.reported(
        open: DownloadAhead.mayFetch(
          onWiFi: onWiFi, hasConnection: hasConnection, wifiOnly: wifiOnly, lowData: lowData))
    }
    // On the subway, no network at all: nothing to look at. Then mobile data: look.
    XCTAssertFalse(report(onWiFi: false, hasConnection: false))
    XCTAssertTrue(report(onWiFi: false, hasConnection: true))
    XCTAssertFalse(report(onWiFi: false, hasConnection: true))
    // Down and up once more.
    XCTAssertFalse(report(onWiFi: false, hasConnection: false))
    XCTAssertTrue(report(onWiFi: false, hasConnection: true))
    // With "Download only on Wi-Fi" on, mobile data fetches nothing, so it is not a look.
    var strict = DownloadAhead.NetworkWatch()
    XCTAssertFalse(
      strict.reported(
        open: DownloadAhead.mayFetch(
          onWiFi: false, hasConnection: true, wifiOnly: true, lowData: false)))
  }

  func testLowDataModeBeingTurnedOffCountsAsTheNetworkComingBack() {
    var watch = DownloadAhead.NetworkWatch()
    func report(lowData: Bool) -> Bool {
      watch.reported(
        open: DownloadAhead.mayFetch(
          onWiFi: true, hasConnection: true, wifiOnly: false, lowData: lowData))
    }
    // On Wi-Fi in Low Data Mode, where nothing starts, so there is nothing to look at.
    XCTAssertFalse(report(lowData: true))
    // Turned off: now there is.
    XCTAssertTrue(report(lowData: false))
    // Turned on again and off again: once more.
    XCTAssertFalse(report(lowData: true))
    XCTAssertTrue(report(lowData: false))
  }

  func testTheFirstReportThatMayFetchAfterTheAppOpensIsALook() {
    // The network is not known until the first report, so an app that opens with the network up
    // has only looked at Up Next with it closed so far.
    var watch = DownloadAhead.NetworkWatch()
    XCTAssertTrue(watch.reported(open: true))
    var away = DownloadAhead.NetworkWatch()
    XCTAssertFalse(away.reported(open: false))
  }

  func testTurningDownloadOnlyOnWiFiOnOverMobileDataStillLooksWhenWiFiComes() {
    var watch = DownloadAhead.NetworkWatch()
    func fetches(onWiFi: Bool, wifiOnly: Bool) -> Bool {
      DownloadAhead.mayFetch(
        onWiFi: onWiFi, hasConnection: true, wifiOnly: wifiOnly, lowData: false)
    }
    // On mobile data with the switch off: open, and the look is made.
    XCTAssertTrue(watch.reported(open: fetches(onWiFi: false, wifiOnly: false)))
    // The listener turns the switch on. The network did not change, but what it allows did, and
    // the player recomputes the watch from the current path (PodcastNetwork.wifiOnlyChanged).
    XCTAssertFalse(watch.reported(open: fetches(onWiFi: false, wifiOnly: true)))
    // Wi-Fi comes: a look, which starts what waited.
    XCTAssertTrue(watch.reported(open: fetches(onWiFi: true, wifiOnly: true)))
    // Without the recompute, the watch would still think the network open and miss it.
    var stale = DownloadAhead.NetworkWatch()
    XCTAssertTrue(stale.reported(open: fetches(onWiFi: false, wifiOnly: false)))
    XCTAssertFalse(stale.reported(open: fetches(onWiFi: true, wifiOnly: true)))
  }

  func testTurningDownloadOnlyOnWiFiOffOverMobileDataOpensTheWatchForTheNextReport() {
    var watch = DownloadAhead.NetworkWatch()
    XCTAssertFalse(watch.reported(open: false))
    // Switched off on mobile data: recomputed, open (the switch's own look is made by its caller).
    XCTAssertTrue(watch.reported(open: true))
    // The next report of the same network is not a second look.
    XCTAssertFalse(watch.reported(open: true))
  }
}
