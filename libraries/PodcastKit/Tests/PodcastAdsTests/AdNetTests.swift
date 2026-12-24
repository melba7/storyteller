import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// The ad net on the phone: the same scores as the Mac's Python, and no trust in a file that is not
/// whole.
final class AdNetTests: XCTestCase {
  static let data = Data(base64Encoded: AdNetFixture.file, options: .ignoreUnknownCharacters)!

  static var lines: [NumberedLine] {
    AdNetFixture.lines.enumerated().map {
      NumberedLine(
        number: $0.offset + 1,
        line: TranscriptLine(start: $0.element.start, end: $0.element.start + 1, text: $0.element.text))
    }
  }

  private func check(_ found: [[Float]], _ expected: [[Float]]) {
    XCTAssertEqual(found.count, expected.count)
    for (line, (mine, theirs)) in zip(found, expected).enumerated() {
      for (at, (a, b)) in zip(mine, theirs).enumerated() {
        XCTAssertEqual(a, b, accuracy: 0.002, "line \(line + 1), score \(at)")
      }
    }
  }

  func testItGivesTheMacsScores() throws {
    let net = try XCTUnwrap(AdNet(data: Self.data))
    check(
      net.scores(lines: Self.lines, show: AdNetFixture.feeds[1], duration: AdNetFixture.length),
      AdNetFixture.scores)
  }

  func testAShowItDoesNotKnowAndNoLength() throws {
    let net = try XCTUnwrap(AdNet(data: Self.data))
    check(net.scores(lines: Self.lines, show: nil, duration: nil), AdNetFixture.scoresOfAnotherShow)
    check(net.scores(lines: Self.lines, show: "x", duration: 0), AdNetFixture.scoresOfAnotherShow)
  }

  func testAShowIsNamedByTheReadersOwnId() throws {
    let net = try XCTUnwrap(
      AdNet(data: Self.data, showOf: MacFiles.table([FeedKey.key(AdNetFixture.feeds[1]): "show-7"])))
    check(
      net.scores(lines: Self.lines, show: "show-7", duration: AdNetFixture.length), AdNetFixture.scores)
  }

  func testNoLinesGiveNothing() throws {
    let net = try XCTUnwrap(AdNet(data: Self.data))
    XCTAssertEqual(net.scores(lines: [], show: nil, duration: nil).count, 0)
    XCTAssertEqual(net.spans(lines: [], show: nil, duration: nil), [])
  }

  func testTheFileSaysHowItWasTaught() throws {
    let info = try XCTUnwrap(AdNet(data: Self.data)).info
    XCTAssertEqual(
      info,
      TeachingFiles.ModelInfo(writtenAt: 1_750_000_000_000, episodes: 12, precision: 0.9, recall: 0.8))
  }

  // MARK: A file that is not whole

  func testDamagedFilesAreRefused() {
    XCTAssertNil(AdNet(data: Data()))
    XCTAssertNil(AdNet(data: Data("{\"version\": 1}".utf8)))
    XCTAssertNil(AdNet(data: Self.data.dropLast(1)))
    XCTAssertNil(AdNet(data: Self.data.prefix(40)))
    var other = Self.data
    other[0] = 66
    XCTAssertNil(AdNet(data: other))
  }

  private func changed(_ from: String, _ to: String) -> AdNet? {
    // The head keeps its length, so every table stays where it is.
    precondition(from.utf8.count == to.utf8.count)
    var data = Self.data
    guard let range = data.range(of: Data(from.utf8)) else {
      XCTFail("\(from) is not in the head")
      return nil
    }
    data.replaceSubrange(range, with: Data(to.utf8))
    return AdNet(data: data)
  }

  func testAFileOfAnotherShapeIsRefused() {
    XCTAssertNotNil(changed("\"bias\":-1.5", "\"bias\":-1.6"))
    XCTAssertNil(changed("\"version\":1", "\"version\":2"))
    XCTAssertNil(changed("\"sort\":\"words\"", "\"sort\":\"lines\""))
    XCTAssertNil(changed("\"word\":6", "\"word\":7"), "the table of words is not that wide")
    XCTAssertNil(changed("\"steps\":[1,2]", "\"steps\":[1,0]"))
    XCTAssertNil(changed("\"name\":\"step1.mix\"", "\"name\":\"step9.mix\""))
    XCTAssertNil(changed("\"kind\":\"u32\"", "\"kind\":\"u16\""))
  }

  // MARK: The end of the lines

  func testTheLastLineOfAnEpisodeStillBeingWrittenDownIsAnOrdinaryLine() {
    let lines = Self.lines
    let words = lines.map { AdNetLines.words(of: $0.text) }
    let none = [Float](repeating: 0, count: lines.count)
    func last(_ duration: Double) -> [Float] {
      Array(AdNetLines.facts(lines, words: words, unknown: none, duration: duration).suffix(AdNetLines.facts))
    }
    // The last line starts at 140 s. It lasts up to the end of the episode when that is near, and
    // 5 seconds when most of the episode is still to come.
    XCTAssertEqual(last(150)[0], Float(log1p(10.0) / 3), accuracy: 0.0001)
    XCTAssertEqual(last(3600)[0], Float(log1p(5.0) / 3), accuracy: 0.0001)
    XCTAssertEqual(last(3600)[12], Float(log1p(5 - 0.37 * 3 - 0.2)), accuracy: 0.0001)
  }
}
