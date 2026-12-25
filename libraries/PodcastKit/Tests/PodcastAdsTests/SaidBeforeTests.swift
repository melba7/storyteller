import XCTest

@testable import PodcastAds

/// What the phone knows of an episode's words from the ones before it: the same numbers as the Mac's
/// Python (`SaidBeforeFixture`), and what is no sign of an ad.
final class SaidBeforeTests: XCTestCase {
  private struct Fixture: Decodable {
    struct Episode: Decodable {
      var show: String
      var lines: [String]
    }
    var show: String
    var lines: [String]
    var episodes: [Episode]
    var facts: [[Float]]
  }

  private func remembered(_ show: String, _ lines: [String]) -> SaidBefore.Episode {
    SaidBefore.Episode(show: show, passages: SaidPassages(lines: lines))
  }

  /// Lines of ten words that are nowhere else.
  private func talk(_ name: String, lines: Int) -> [String] {
    (0..<lines).map { line in (0..<10).map { "\(name)\(line)x\($0)" }.joined(separator: " ") }
  }

  /// The facts line by line.
  private func facts(_ said: SaidBefore, _ lines: [String], show: String? = "boat") -> [[Float]] {
    let all = said.facts(of: lines, show: show)
    XCTAssertEqual(all.count, lines.count * SaidBefore.facts)
    return lines.indices.map { Array(all[($0 * SaidBefore.facts)..<(($0 + 1) * SaidBefore.facts)]) }
  }

  func testItGivesTheMacsFacts() throws {
    let fixture = try JSONDecoder().decode(Fixture.self, from: Data(SaidBeforeFixture.json.utf8))
    let said = SaidBefore(episodes: fixture.episodes.map { remembered($0.show, $0.lines) })
    let found = facts(said, fixture.lines, show: fixture.show)
    XCTAssertEqual(found.count, fixture.facts.count)
    for (line, (mine, theirs)) in zip(found, fixture.facts).enumerated() {
      XCTAssertEqual(mine.count, theirs.count)
      for (at, (a, b)) in zip(mine, theirs).enumerated() {
        XCTAssertEqual(a, b, accuracy: 0.0002, "line \(line + 1), fact \(at)")
      }
    }
  }

  func testWithNothingRememberedNothingWasSaid() {
    XCTAssertEqual(facts(SaidBefore(), ["We'll be right back.", ""]), Array(repeating: Array(repeating: 0, count: 10), count: 2))
    XCTAssertEqual(SaidBefore().facts(of: [], show: nil), [])
    let said = SaidBefore(episodes: [remembered("boat", ["Too short."]), remembered("tea", [])])
    XCTAssertEqual(facts(said, ["", "Too short."]).map { $0[0] }, [0, 0])
  }

  func testAFewOtherWordsDoNotEndAStretch() {
    let before = talk("ad", lines: 3)
    func heard(_ others: Int) -> [Float] {
      let other = (0..<others).map { "other\($0)" }.joined(separator: " ")
      let lines = [before[0], other, before[1] + " " + before[2]] + talk("boat", lines: 3)
      return facts(SaidBefore(episodes: [remembered("tea", before)]), lines).map { $0[0] }
    }
    XCTAssertEqual(heard(3), [1, 1, 1, 0, 0, 0])
    XCTAssertEqual(heard(4), [1, 0, 1, 0, 0, 0])
  }

  func testAPieceOfAShowThatIsPlayedAgainIsNoAd() {
    let ad = talk("ad", lines: 12)
    let piece = talk("piece", lines: 51)
    let said = SaidBefore(episodes: [remembered("tea", ad + talk("tea", lines: 9) + piece)])
    let found = facts(said, talk("new", lines: 80) + ad + talk("more", lines: 5) + piece)
    XCTAssertEqual(found.map { $0[0] }, [Float](repeating: 0, count: 80) + [Float](repeating: 1, count: 12) + [Float](repeating: 0, count: 56))
    // A shorter piece could be a long ad.
    XCTAssertEqual(facts(said, piece.dropLast() + talk("new", lines: 49)).first?[0], 1)
  }

  func testTheSameEpisodeAgainIsNotCounted() {
    // Every tenth line is new, so no stretch is long.
    let first = talk("first", lines: 120)
    let again = first.enumerated().map { $0.offset % 10 == 9 ? talk("new\($0.offset)y", lines: 1)[0] : $0.element }
    let said = SaidBefore(episodes: [remembered("tea", first), remembered("boat", talk("boat", lines: 4))])
    let found = facts(said, again)
    XCTAssertEqual(found.map { $0[0] }.max(), 0)
    XCTAssertEqual(found[0][8], Float(log1p(1.0) / 7), accuracy: 0.0001)
  }

  func testTheStartOfTheSameEpisodeIsNotCountedAndAStartThatIsAllAdsIs() {
    let start = talk("first", lines: 20)
    let before = [remembered("tea", start + talk("tea", lines: 100)), remembered("boat", talk("boat", lines: 4))]
    let found = facts(SaidBefore(episodes: before), start)
    XCTAssertEqual(found.map { $0[0] }.max(), 0)
    XCTAssertEqual(found[0][8], Float(log1p(1.0) / 7), accuracy: 0.0001)
    // What two episodes begin with is an ad, and what is half of the start is no whole episode.
    let ads = SaidBefore(episodes: before + [remembered("sea", start + talk("sea", lines: 9))])
    XCTAssertEqual(facts(ads, start).map { $0[0] }.min(), 1)
    XCTAssertEqual(
      facts(SaidBefore(episodes: before), start + talk("new", lines: 20)).map { $0[0] },
      [Float](repeating: 1, count: 20) + [Float](repeating: 0, count: 20))
  }

  func testThePassagesComeBackFromAFile() throws {
    let lines = talk("ad", lines: 2)
    let passages = SaidPassages(lines: lines)
    XCTAssertEqual(passages.count, 14)
    XCTAssertEqual(SaidPassages(data: passages.data), passages)
    XCTAssertNil(SaidPassages(data: passages.data.dropLast()))
    // Also from a piece of a longer file, whose bytes begin anywhere.
    let piece = try XCTUnwrap(SaidPassages(data: (Data([1, 2, 3]) + passages.data).dropFirst(3)))
    let said = SaidBefore(episodes: [SaidBefore.Episode(show: "tea", passages: piece)])
    XCTAssertEqual(facts(said, lines + talk("boat", lines: 2)).map { $0[0] }, [1, 1, 0, 0])
  }
}
