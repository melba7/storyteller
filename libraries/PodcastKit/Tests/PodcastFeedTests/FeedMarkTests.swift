import XCTest

@testable import PodcastFeed

final class FeedMarkTests: XCTestCase {
  func testHashOfKnownBytes() {
    XCTAssertEqual(FeedMark.hash(of: Data()), "cbf29ce484222325-0")
    XCTAssertEqual(FeedMark.hash(of: Data("a".utf8)), "af63dc4c8601ec8c-1")
    XCTAssertEqual(FeedMark.hash(of: Data("foobar".utf8)), "85944171f73967e8-6")
  }

  func testDifferentBytesAndDifferentLengthsDiffer() {
    XCTAssertNotEqual(FeedMark.hash(of: Data("abc".utf8)), FeedMark.hash(of: Data("abd".utf8)))
    XCTAssertNotEqual(FeedMark.hash(of: Data([0])), FeedMark.hash(of: Data([0, 0])))
    XCTAssertEqual(FeedMark.hash(of: Data("abc".utf8)), "e71fa2190541574b-3")
  }

  func testJSONRoundTrip() {
    let mark = FeedMark(etag: "\"v1\"", lastModified: "Mon, 01 Jan 2024 00:00:00 GMT", data: Data("x".utf8))
    XCTAssertEqual(FeedMark(json: mark.json), mark)
  }

  func testAMarkIsReadBackByTheBuildThatKeptIt() {
    let mark = FeedMark(etag: "\"v1\"", lastModified: nil, data: Data("x".utf8))
    let kept = mark.kept(byBuild: "2.12.0-51")
    XCTAssertEqual(FeedMark(kept: kept, byBuild: "2.12.0-51"), mark)
  }

  func testAMarkKeptByAnotherBuildIsNotUsed() {
    let mark = FeedMark(etag: "\"v1\"", lastModified: nil, data: Data("x".utf8))
    XCTAssertNil(FeedMark(kept: mark.kept(byBuild: "2.12.0-51"), byBuild: "2.12.0-52"))
    XCTAssertNil(FeedMark(kept: mark.kept(byBuild: "2.12.0-5"), byBuild: "2.12.0-51"))
    // A mark with no build in front (kept before builds were told apart) starts over too.
    XCTAssertNil(FeedMark(kept: mark.json, byBuild: "2.12.0-51"))
    XCTAssertNil(FeedMark(kept: nil, byBuild: "2.12.0-51"))
    XCTAssertNil(FeedMark(kept: "2.12.0-51|not json", byBuild: "2.12.0-51"))
  }

  func testUnreadableJSONGivesNil() {
    XCTAssertNil(FeedMark(json: nil))
    XCTAssertNil(FeedMark(json: ""))
    XCTAssertNil(FeedMark(json: "not json"))
    XCTAssertNil(FeedMark(json: "{\"hash\":\"\"}"))
    XCTAssertNil(FeedMark(json: "{\"etag\":\"a\"}"))
  }

  func testRequestHeaders() {
    let both = FeedMark(etag: "\"v1\"", lastModified: "Mon", data: Data())
    XCTAssertEqual(both.requestHeaders, ["If-None-Match": "\"v1\"", "If-Modified-Since": "Mon"])
    let none = FeedMark(etag: "  ", lastModified: "", data: Data())
    XCTAssertNil(none.etag)
    XCTAssertNil(none.lastModified)
    XCTAssertEqual(none.requestHeaders, [:])
  }

  func testWeakEtagIsPassedThroughUntouched() {
    let mark = FeedMark(etag: "W/\"x\"", lastModified: nil, data: Data())
    XCTAssertEqual(mark.requestHeaders, ["If-None-Match": "W/\"x\""])
  }

  func testSameContentComparesTheHashOnly() {
    let first = FeedMark(etag: "a", lastModified: nil, data: Data("x".utf8))
    let second = FeedMark(etag: "b", lastModified: "Mon", data: Data("x".utf8))
    let third = FeedMark(etag: "a", lastModified: nil, data: Data("y".utf8))
    XCTAssertTrue(first.sameContent(as: second))
    XCTAssertFalse(first.sameContent(as: third))
  }
}
