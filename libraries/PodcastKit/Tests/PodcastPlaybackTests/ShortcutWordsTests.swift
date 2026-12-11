import XCTest

@testable import PodcastPlayback

final class ShortcutWordsTests: XCTestCase {
  func testSkippingAKnownAdSaysSo() {
    XCTAssertEqual(ShortcutWords.skipAd(.leftAd), "Skipped the ad")
  }

  func testSkippingWithNoAdKnownSaysItJustWentAhead() {
    XCTAssertEqual(ShortcutWords.skipAd(.wentAhead), "Skipped ahead")
  }

  func testSkippingWithNothingLoadedSaysThereIsNothingToSkip() {
    XCTAssertEqual(ShortcutWords.skipAd(.nothing), "Nothing to skip")
  }

  func testUndoSaysBackInTheAdOrThatThereIsNothingToUndo() {
    XCTAssertEqual(ShortcutWords.undo(undone: true), "Back in the ad")
    XCTAssertEqual(ShortcutWords.undo(undone: false), "Nothing to undo")
  }

  func testBookmarkSaysTheMinutesAndSeconds() {
    XCTAssertEqual(ShortcutWords.bookmark(at: 754), "Bookmarked at 12:34")
    XCTAssertEqual(ShortcutWords.bookmark(at: 5.9), "Bookmarked at 0:05")
  }

  func testBookmarkPastAnHourSaysTheHour() {
    XCTAssertEqual(ShortcutWords.bookmark(at: 3_725), "Bookmarked at 1:02:05")
  }

  func testBookmarkWithNoPlaceSaysNothingWasBookmarked() {
    XCTAssertEqual(ShortcutWords.bookmark(at: nil), "Nothing to bookmark")
  }

  func testBadPlacesAreTakenAsTheStart() {
    XCTAssertEqual(ShortcutWords.bookmark(at: -3), "Bookmarked at 0:00")
    XCTAssertEqual(ShortcutWords.bookmark(at: .nan), "Bookmarked at 0:00")
  }

  func testPlayPauseSaysWhatItDid() {
    XCTAssertEqual(ShortcutWords.playPause(nowPlaying: true), "Playing")
    XCTAssertEqual(ShortcutWords.playPause(nowPlaying: false), "Paused")
    XCTAssertEqual(ShortcutWords.playPause(nowPlaying: nil), "Nothing is playing")
  }
}
