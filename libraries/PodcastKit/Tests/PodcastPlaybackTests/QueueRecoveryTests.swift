import XCTest

@testable import PodcastPlayback

final class QueueRecoveryTests: XCTestCase {
  func testDecision() {
    XCTAssertTrue(
      QueueStartNote.shouldRecover(fromAddress: true, hasPlayed: false, alreadyRecovered: false))
    XCTAssertFalse(
      QueueStartNote.shouldRecover(fromAddress: false, hasPlayed: false, alreadyRecovered: false))
    XCTAssertFalse(
      QueueStartNote.shouldRecover(fromAddress: true, hasPlayed: true, alreadyRecovered: false))
    XCTAssertFalse(
      QueueStartNote.shouldRecover(fromAddress: true, hasPlayed: false, alreadyRecovered: true))
  }

  func testRecoversOncePerEnding() {
    var note = QueueStartNote()
    note.queueStarted(fromAddress: true, recovered: false)
    XCTAssertTrue(note.failed())
    // The recovery starts a second address that fails too: no second recovery.
    note.queueStarted(fromAddress: true, recovered: note.recovered)
    XCTAssertFalse(note.failed())
  }

  func testPlayingClearsAndListenerClears() {
    var note = QueueStartNote()
    note.queueStarted(fromAddress: true, recovered: true)
    note.playedAudio()
    XCTAssertFalse(note.failed())
    note.queueStarted(fromAddress: true, recovered: false)
    XCTAssertTrue(note.failed())
    note.listenerStarted()
    XCTAssertEqual(note, QueueStartNote())
    XCTAssertFalse(note.failed())
  }

  func testFileStartDoesNotRecover() {
    var note = QueueStartNote()
    note.queueStarted(fromAddress: false, recovered: false)
    XCTAssertFalse(note.failed())
  }
}
