import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// The ad reader on the phone: the same word pieces and scores as the Mac's Python (`AdReaderFixture`),
/// nothing read twice, and no trust in a file that is not whole.
final class AdReaderTests: XCTestCase {
  static var lines: [NumberedLine] {
    AdReaderFixture.lines.enumerated().map {
      NumberedLine(
        number: $0.offset + 1,
        line: TranscriptLine(start: $0.element.start, end: $0.element.start + 1, text: $0.element.text))
    }
  }

  private func words() throws -> AdReaderWords {
    try XCTUnwrap(AdReaderWords(list: XCTUnwrap(AdNetFile(data: AdReaderFixture.data)).text("list")))
  }

  private func check(_ found: [[Float]]?, _ expected: [[Float]]) throws {
    let found = try XCTUnwrap(found)
    XCTAssertEqual(found.count, expected.count)
    for (line, (mine, theirs)) in zip(found, expected).enumerated() {
      XCTAssertEqual(mine.count, theirs.count)
      for (at, (a, b)) in zip(mine, theirs).enumerated() {
        XCTAssertEqual(a, b, accuracy: 0.002, "line \(line + 1), score \(at)")
      }
    }
  }

  func testTheWordPiecesAreTheMacs() throws {
    let words = try words()
    for (line, pieces) in zip(AdReaderFixture.lines, AdReaderFixture.pieces) {
      XCTAssertEqual(words.pieces(of: line.text), pieces, line.text)
    }
  }

  func testAWordOfNoPiecesIsUnknownAsAWhole() throws {
    let words = try words()
    let long = String(repeating: "a", count: AdReaderWords.longestWord + 1)
    XCTAssertEqual(words.pieces(of: "riverx \(long)"), [words.unknown, words.unknown])
    XCTAssertEqual(words.pieces(of: " \u{200B}\n"), [])
  }

  func testItGivesTheMacsScores() throws {
    let reader = try XCTUnwrap(AdReader(data: AdReaderFixture.data))
    try check(
      reader.scores(lines: Self.lines, name: AdReaderFixture.show, duration: AdReaderFixture.duration),
      AdReaderFixture.scores)
    XCTAssertEqual(reader.scores(lines: [], name: nil, duration: nil), [])
  }

  /// What was said before the lines of the fixture.
  static var said: SaidBefore {
    SaidBefore(
      episodes: AdReaderSaidFixture.before.map {
        SaidBefore.Episode(show: $0.show, passages: SaidPassages(lines: $0.lines))
      })
  }

  func testAReaderThatIsToldWhatWasSaidBeforeGivesTheMacsScores() throws {
    let reader = try XCTUnwrap(AdReader(data: AdReaderSaidFixture.data))
    var asked: [[String]] = []
    let found = reader.scores(
      lines: Self.lines, name: AdReaderFixture.show, duration: AdReaderFixture.duration
    ) { texts in
      asked.append(texts)
      return Self.said.facts(of: texts, show: AdReaderSaidFixture.show)
    }
    try check(found, AdReaderSaidFixture.scores)
    XCTAssertEqual(asked, [AdReaderFixture.lines.map(\.text)])
    // The reader from before is not told, and nothing is counted for it.
    let old = try XCTUnwrap(AdReader(data: AdReaderFixture.data))
    _ = old.scores(lines: Self.lines, name: nil, duration: nil) { _ in
      XCTFail("nothing is to be counted")
      return []
    }
  }

  // MARK: The windows

  func testWindowsHoldWholeLinesAndEachLineIsReadWhereItStandsMostInside() throws {
    let words = try words()
    let lines = (0..<9).map { [Int32](repeating: $0 + 10, count: 3) }
    let windows = AdReaderLines.allWindows(lines, name: [7], size: 15, words: words)
    // [CLS] 7 [SEP] and three lines of three pieces, each with its [SEP].
    XCTAssertEqual(windows.map(\.first), [0, 3, 6, 1, 4, 7])
    XCTAssertEqual(windows.map(\.lines.count), [3, 3, 3, 3, 3, 2])
    XCTAssertEqual(
      windows[1].pieces, [words.opening, 7, words.closing] + [13, 13, 13, words.closing]
        + [14, 14, 14, words.closing] + [15, 15, 15, words.closing])
    XCTAssertEqual(windows[1].lines, [3..<6, 7..<10, 11..<14])
    let places = AdReaderLines.places(of: windows, lines: 9, size: 15)
    // The first and the last lines count as inside where the transcript begins and ends.
    XCTAssertEqual(places.map(\.window), [0, 3, 3, 1, 4, 4, 2, 2, 2])
    XCTAssertEqual(places.map(\.line), [0, 0, 1, 0, 0, 1, 0, 1, 2])
  }

  func testALineLongerThanAWindowIsCut() throws {
    let words = try words()
    let windows = AdReaderLines.allWindows(
      [[Int32](repeating: 9, count: 50), [8]], name: [], size: 16, words: words)
    XCTAssertEqual(windows.map(\.pieces.count), [16, 3])
  }

  func testATranscriptThatGrowsIsNotReadAgainFromItsStart() throws {
    let reader = try XCTUnwrap(AdReader(data: AdReaderFixture.data))
    var lines: [NumberedLine] = []
    for round in 0..<12 {
      for line in AdReaderFixture.lines {
        let start = Double(round) * 150 + line.start
        lines.append(
          NumberedLine(
            number: lines.count + 1,
            line: TranscriptLine(start: start, end: start + 1, text: "\(line.text) talk \(round)")))
      }
    }
    _ = reader.scores(lines: Array(lines.prefix(100)), name: nil, duration: nil)
    let first = reader.windowsRead
    _ = reader.scores(lines: Array(lines.prefix(100)), name: nil, duration: nil)
    XCTAssertEqual(reader.windowsRead, first, "the same text is not read again")
    let grown = reader.scores(lines: lines, name: nil, duration: nil)
    let fresh = try XCTUnwrap(AdReader(data: AdReaderFixture.data))
    let whole = fresh.scores(lines: lines, name: nil, duration: nil)
    XCTAssertEqual(grown, whole)
    XCTAssertLessThan(reader.windowsRead - first, fresh.windowsRead / 2)
  }

  func testACancelledTaskGetsNothing() async throws {
    let reader = try XCTUnwrap(AdReader(data: AdReaderFixture.data))
    let lines = Self.lines
    let task = Task.detached { () -> Bool in
      while !Task.isCancelled { await Task.yield() }
      return reader.scores(lines: lines, name: nil, duration: nil) == nil
    }
    task.cancel()
    let nothing = await task.value
    XCTAssertTrue(nothing)
    XCTAssertEqual(reader.windowsRead, 0)
  }

  // MARK: The file

  func testAFileThatIsNotWholeIsRefused() throws {
    let data = AdReaderFixture.data
    XCTAssertNil(AdReader(data: data.dropLast(1)))
    XCTAssertNil(AdReader(data: Data("ADNET 1\n".utf8)))
    XCTAssertNil(AdReader(data: AdNetTests.data), "the ad net's file is another thing")
    XCTAssertNil(AdNet(data: data))
    for (old, new) in [
      ("\"version\":1", "\"version\":2"), ("\"heads\":2", "\"heads\":3"), ("\"rows\":64,\"share\"", "\"rows\":65,\"share\""),
      ("\"layers\":2", "\"layers\":3"), ("\"share\":0.6", "\"share\":1.6"), ("[UNK]", "[UNX]"),
    ] {
      XCTAssertNil(AdReader(data: try Self.changed(data, old, new)), new)
    }
    let told = AdReaderSaidFixture.data
    XCTAssertNil(AdReader(data: try Self.changed(told, "\"said\":10", "\"said\":11")), "it wants to be told more")
    XCTAssertNil(AdReader(data: try Self.changed(told, "\"said\":10", "\"sate\":10")), "its first layer is too wide")
  }

  /// The file with one text in it changed for another of the same length.
  private static func changed(_ data: Data, _ old: String, _ new: String) throws -> Data {
    var data = data
    let place = try XCTUnwrap(data.range(of: Data(old.utf8)), old)
    data.replaceSubrange(place, with: Data(new.utf8))
    return data
  }
}
