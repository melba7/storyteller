import XCTest

@testable import PodcastChapters

final class LockScreenLineTests: XCTestCase {
  func testChapterAndShowAreJoined() {
    XCTAssertEqual(
      LockScreenLine.artist(chapter: "The long road", show: "Road Stories"),
      "The long road · Road Stories")
  }

  func testNoChapterIsTheShowAlone() {
    XCTAssertEqual(LockScreenLine.artist(chapter: nil, show: "Road Stories"), "Road Stories")
    XCTAssertEqual(LockScreenLine.artist(chapter: "  \n ", show: "Road Stories"), "Road Stories")
  }

  func testNoShowIsTheChapterAlone() {
    XCTAssertEqual(LockScreenLine.artist(chapter: "The long road", show: " "), "The long road")
  }

  func testNeitherIsEmpty() {
    XCTAssertEqual(LockScreenLine.artist(chapter: nil, show: ""), "")
  }

  func testBothAreTrimmedAndLineBreaksBecomeSpaces() {
    XCTAssertEqual(
      LockScreenLine.artist(chapter: "  Part one\nof two ", show: " Show \t"),
      "Part one of two · Show")
  }

  func testALongChapterTitleIsCutWithAnEllipsis() {
    let long = String(repeating: "a", count: 80)
    let line = LockScreenLine.artist(chapter: long, show: "Show")
    XCTAssertEqual(line, String(repeating: "a", count: 59) + "…" + " · Show")
  }

  func testATitleOfExactlyTheCapIsKept() {
    let exact = String(repeating: "b", count: 60)
    XCTAssertEqual(LockScreenLine.artist(chapter: exact, show: "S"), exact + " · S")
  }

  func testTheCutDoesNotLeaveASpaceBeforeTheEllipsis() {
    let title = String(repeating: "word ", count: 20)
    let line = LockScreenLine.artist(chapter: title, show: "S")
    XCTAssertTrue(line.hasSuffix("word… · S"))
  }
}
