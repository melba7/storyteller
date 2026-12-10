import XCTest

@testable import PodcastDownloads

/// Which downloads start again when "Download only on Wi-Fi" is switched.
final class NetworkPolicyRestartTests: XCTestCase {
  private func entry(
    _ state: DownloadState = .downloading(bytes: 1, expected: 9), automatic: Bool = false,
    ahead: Bool = false
  ) -> DownloadEntry {
    DownloadEntry(
      episodeId: "a", url: "https://cdn.example.com/a.mp3", fileExtension: "mp3", state: state,
      automatic: automatic, ahead: ahead)
  }

  func testAMovingAheadDownloadStartsAgainWhenTheSwitchIsTurnedOn() {
    XCTAssertTrue(
      NetworkPolicy.restartsForWifiOnly(entry(automatic: true, ahead: true), was: false, now: true))
  }

  func testAnAheadDownloadThatWaitsForWifiStartsAgainWhenTheSwitchIsTurnedOff() {
    XCTAssertTrue(
      NetworkPolicy.restartsForWifiOnly(
        entry(.queued, automatic: true, ahead: true), was: true, now: false))
  }

  func testTheListenersOwnDownloadFollowsTheSwitchToo() {
    XCTAssertTrue(NetworkPolicy.restartsForWifiOnly(entry(), was: false, now: true))
    XCTAssertTrue(NetworkPolicy.restartsForWifiOnly(entry(.queued), was: true, now: false))
  }

  func testNothingRestartsWhenTheSwitchStaysWhereItWas() {
    XCTAssertFalse(
      NetworkPolicy.restartsForWifiOnly(entry(automatic: true, ahead: true), was: true, now: true))
    XCTAssertFalse(NetworkPolicy.restartsForWifiOnly(entry(), was: false, now: false))
  }

  func testANewEpisodesAutomaticDownloadAlwaysWaitsForWifiSoItNeverRestarts() {
    let automatic = entry(automatic: true)
    XCTAssertFalse(NetworkPolicy.restartsForWifiOnly(automatic, was: false, now: true))
    XCTAssertFalse(NetworkPolicy.restartsForWifiOnly(automatic, was: true, now: false))
  }

  func testAFinishedOrFailedDownloadNeverRestarts() {
    let done = DownloadState.downloaded(
      file: "f.mp3", sha256: String(repeating: "a", count: 64), bytes: 10, date: Date())
    XCTAssertFalse(NetworkPolicy.restartsForWifiOnly(entry(done), was: false, now: true))
    XCTAssertFalse(
      NetworkPolicy.restartsForWifiOnly(entry(.failed(reason: "no")), was: true, now: false))
  }
}
