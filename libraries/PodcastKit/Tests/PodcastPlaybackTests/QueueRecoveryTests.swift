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

  func testAStartWithoutAByteIsGivenUp() {
    // The phone says it is connected and nothing comes through (a tunnel, a login page).
    var note = QueueStartNote()
    note.queueStarted(fromAddress: true, recovered: false)
    XCTAssertTrue(note.givesUp(wantsToPlay: true, waiting: true, hasBytes: false))
    // Slow is not silent, and a pause or a playing episode is left alone.
    XCTAssertFalse(note.givesUp(wantsToPlay: true, waiting: true, hasBytes: true))
    XCTAssertFalse(note.givesUp(wantsToPlay: false, waiting: true, hasBytes: false))
    XCTAssertFalse(note.givesUp(wantsToPlay: true, waiting: false, hasBytes: false))
    note.playedAudio()
    XCTAssertFalse(note.givesUp(wantsToPlay: true, waiting: true, hasBytes: false))
    // The recovery's own start, a file, and what the listener chose are not given up.
    note.queueStarted(fromAddress: true, recovered: true)
    XCTAssertFalse(note.givesUp(wantsToPlay: true, waiting: true, hasBytes: false))
    note.queueStarted(fromAddress: false, recovered: false)
    XCTAssertFalse(note.givesUp(wantsToPlay: true, waiting: true, hasBytes: false))
    note.listenerStarted()
    XCTAssertFalse(note.givesUp(wantsToPlay: true, waiting: true, hasBytes: false))
  }

  func testFileStartDoesNotRecover() {
    var note = QueueStartNote()
    note.queueStarted(fromAddress: false, recovered: false)
    XCTAssertFalse(note.failed())
  }
}
