import XCTest

@testable import PodcastDownloads

/// Which session an ahead download belongs in once the podcast plays with the app in the
/// background.
final class DownloadAheadSessionTests: XCTestCase {
  private func entry(
    _ state: DownloadState = .queued, ahead: Bool = true, automatic: Bool = true
  ) -> DownloadEntry {
    DownloadEntry(
      episodeId: "a", url: "https://cdn.example.com/a.mp3", fileExtension: "mp3", state: state,
      automatic: automatic, ahead: ahead)
  }

  private func moves(
    _ entry: DownloadEntry, background: Bool = true, playing: Bool = true, ordinary: Bool = false
  ) -> Bool {
    DownloadAhead.movesToOrdinarySession(
      entry, appInBackground: background, audioPlaying: playing, inOrdinarySession: ordinary)
  }

  func testAQueuedAheadDownloadInTheBackgroundSessionMovesOnceTheAudioPlaysInTheBackground() {
    XCTAssertTrue(moves(entry()))
  }

  func testItStaysWhileTheAppIsInFrontOrNothingPlays() {
    XCTAssertFalse(moves(entry(), background: false))
    XCTAssertFalse(moves(entry(), playing: false))
  }

  func testItStaysOnceABytePassedOrItIsInTheOrdinarySessionAlready() {
    XCTAssertFalse(moves(entry(.downloading(bytes: 1, expected: 9))))
    XCTAssertFalse(moves(entry(), ordinary: true))
  }

  func testOnlyAnAheadDownloadMoves() {
    XCTAssertFalse(moves(entry(ahead: false)))
    XCTAssertFalse(moves(entry(ahead: false, automatic: false)))
  }

  func testAFinishedOrFailedDownloadNeverMoves() {
    let done = DownloadState.downloaded(
      file: "f.mp3", sha256: String(repeating: "a", count: 64), bytes: 10, date: Date())
    XCTAssertFalse(moves(entry(done)))
    XCTAssertFalse(moves(entry(.failed(reason: "no"))))
  }
}
