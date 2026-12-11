import PodcastTranscripts
import XCTest

@testable import PodcastChapters

final class ChapterMakerTests: XCTestCase {
  /// Each topic has its own words, so a change of topic is a clean change of subject.
  static let topics: [[String]] = [
    ["garden", "tomatoes", "soil", "compost", "seedlings", "watering", "harvest", "pruning"],
    ["engine", "pistons", "gearbox", "torque", "clutch", "exhaust", "brakes", "radiator"],
    ["violin", "melody", "concerto", "orchestra", "rhythm", "chords", "sonata", "tempo"],
    ["voyage", "harbour", "captain", "anchor", "sailors", "compass", "storms", "island"],
  ]
  static let adWords = ["discount", "sponsor", "coupon", "checkout", "subscribe", "offer"]

  /// Lines of five seconds each from `from` to `to`, all about one topic.
  static func lines(topic: Int, from: Double, to: Double, words: [String]? = nil) -> [TranscriptLine] {
    let vocabulary = words ?? topics[topic]
    var result: [TranscriptLine] = []
    var start = from
    var index = Int(from / 5)
    while start < to {
      let text = (0..<10).map { vocabulary[(index * 3 + $0) % vocabulary.count] }.joined(separator: " ")
      result.append(TranscriptLine(start: start, end: start + 5, text: "so " + text))
      start += 5
      index += 1
    }
    return result
  }

  func starts(_ chapters: [MadeChapter]) -> [Double] { chapters.map(\.start) }

  func testCutsWhereTheSubjectChanges() {
    let talk =
      Self.lines(topic: 0, from: 0, to: 600) + Self.lines(topic: 1, from: 600, to: 1200)
      + Self.lines(topic: 2, from: 1200, to: 1800)
    let chapters = ChapterMaker.make(lines: talk, duration: 1800, ads: [])
    XCTAssertEqual(starts(chapters), [0, 600, 1200])
    XCTAssertEqual(chapters.map(\.end), [600, 1200, 1800])
  }

  func testEachChapterHoldsItsOwnFirstWords() {
    let talk = Self.lines(topic: 0, from: 0, to: 600) + Self.lines(topic: 1, from: 600, to: 1200)
    let chapters = ChapterMaker.make(lines: talk, duration: 1200, ads: [])
    XCTAssertEqual(chapters.count, 2)
    XCTAssertTrue(chapters[1].text.contains("engine") || chapters[1].text.contains("pistons"))
    XCTAssertFalse(chapters[1].text.contains("garden"))
    XCTAssertLessThanOrEqual(chapters[0].text.split(separator: " ").count, ChapterMaker.openingWords)
    XCTAssertGreaterThan(chapters[0].text.split(separator: " ").count, 30)
  }

  func testAShortEpisodeHasNoChapters() {
    let talk = Self.lines(topic: 0, from: 0, to: 300) + Self.lines(topic: 1, from: 300, to: 590)
    XCTAssertEqual(ChapterMaker.make(lines: talk, duration: 590, ads: []), [])
  }

  func testATranscriptOfFewLinesHasNoChapters() {
    var talk: [TranscriptLine] = []
    for index in 0..<39 {
      talk.append(
        TranscriptLine(
          start: Double(index) * 30, end: Double(index) * 30 + 10, text: "garden tomatoes soil"))
    }
    XCTAssertEqual(ChapterMaker.make(lines: talk, duration: 1200, ads: []), [])
    talk.append(TranscriptLine(start: 1170, end: 1180, text: "garden soil"))
    XCTAssertFalse(ChapterMaker.make(lines: talk, duration: 1200, ads: []).isEmpty)
  }

  func testAnAdsEndIsACutAndNoCutLiesInsideItOrJustAfter() {
    let words = Self.adWords
    var talk = Self.lines(topic: 0, from: 0, to: 280)
    talk += Self.lines(topic: 0, from: 280, to: 340, words: words)  // the ad
    talk += Self.lines(topic: 0, from: 340, to: 600)
    talk += Self.lines(topic: 1, from: 600, to: 1200)
    let chapters = ChapterMaker.make(lines: talk, duration: 1200, ads: [(start: 280, end: 340)])
    let at = starts(chapters)
    XCTAssertEqual(at.first, 0)
    XCTAssertTrue(at.contains(340))
    XCTAssertTrue(at.contains(600))
    XCTAssertFalse(at.contains { $0 > 280 && $0 < 340 })
    XCTAssertFalse(chapters.contains { $0.text.contains("coupon") })
  }

  func testAValleyJustAfterAnAdIsNotACut() {
    var talk = Self.lines(topic: 0, from: 0, to: 570)
    talk += Self.lines(topic: 0, from: 570, to: 590, words: Self.adWords)
    talk += Self.lines(topic: 0, from: 590, to: 600)
    talk += Self.lines(topic: 1, from: 600, to: 1200)
    let chapters = ChapterMaker.make(lines: talk, duration: 1200, ads: [(start: 570, end: 590)])
    let at = starts(chapters)
    XCTAssertTrue(at.contains(590))
    XCTAssertFalse(at.contains(600))
  }

  func testAnAdAtTheEndOfTheEpisodeMakesNoCut() {
    var talk = Self.lines(topic: 0, from: 0, to: 900)
    talk += Self.lines(topic: 0, from: 900, to: 1000, words: Self.adWords)
    let chapters = ChapterMaker.make(lines: talk, duration: 1000, ads: [(start: 900, end: 1000)])
    XCTAssertEqual(starts(chapters).first, 0)
    XCTAssertFalse(starts(chapters).contains { $0 >= 1000 })
  }

  func testTooShortChaptersAreMergedAway() {
    // A two-minute detour inside a long talk is not a chapter.
    let talk =
      Self.lines(topic: 0, from: 0, to: 600) + Self.lines(topic: 1, from: 600, to: 720)
      + Self.lines(topic: 0, from: 720, to: 1320)
    let chapters = ChapterMaker.make(lines: talk, duration: 1320, ads: [])
    for chapter in chapters { XCTAssertGreaterThanOrEqual(chapter.end - chapter.start, 240) }
  }

  func testALongTalkOnOneSubjectIsSplitIntoChaptersOfFourToFifteenMinutes() {
    let talk = Self.lines(topic: 3, from: 0, to: 2400)
    let chapters = ChapterMaker.make(lines: talk, duration: 2400, ads: [])
    XCTAssertGreaterThan(chapters.count, 2)
    for chapter in chapters {
      XCTAssertGreaterThanOrEqual(chapter.end - chapter.start, 240)
      XCTAssertLessThanOrEqual(chapter.end - chapter.start, 900)
    }
    XCTAssertEqual(starts(chapters).first, 0)
    XCTAssertEqual(chapters.last?.end, 2400)
  }

  func testCutsLandOnTheStartOfALine() {
    let talk =
      Self.lines(topic: 0, from: 0, to: 620) + Self.lines(topic: 1, from: 620, to: 1240)
      + Self.lines(topic: 2, from: 1240, to: 2000)
    let chapters = ChapterMaker.make(lines: talk, duration: 2000, ads: [])
    let lineStarts = Set(talk.map(\.start))
    for chapter in chapters.dropFirst() { XCTAssertTrue(lineStarts.contains(chapter.start)) }
  }

  func testTheSameInputGivesTheSameChaptersWhateverTheOrderOfTheLines() {
    let talk =
      Self.lines(topic: 0, from: 0, to: 700) + Self.lines(topic: 3, from: 700, to: 1500)
      + Self.lines(topic: 1, from: 1500, to: 2400)
    let first = ChapterMaker.make(lines: talk, duration: 2400, ads: [])
    XCTAssertEqual(first, ChapterMaker.make(lines: talk, duration: 2400, ads: []))
    XCTAssertEqual(first, ChapterMaker.make(lines: talk.reversed(), duration: 2400, ads: []))
  }

  func testBadTimesAreIgnored() {
    var talk = Self.lines(topic: 0, from: 0, to: 600) + Self.lines(topic: 1, from: 600, to: 1200)
    talk.append(TranscriptLine(start: .nan, end: 1, text: "garden"))
    talk.append(TranscriptLine(start: -5, end: 1, text: "garden"))
    let chapters = ChapterMaker.make(
      lines: talk, duration: 1200, ads: [(start: .nan, end: 5), (start: 50, end: 40)])
    XCTAssertEqual(starts(chapters), [0, 600])
    XCTAssertEqual(ChapterMaker.make(lines: talk, duration: .infinity, ads: []), [])
  }

  func testOpeningTextSkipsAdsAndCapsTheWords() {
    let talk = Self.lines(topic: 0, from: 0, to: 100) + Self.lines(topic: 1, from: 100, to: 200)
    let text = ChapterMaker.openingText(
      lines: talk, ads: [(start: 100, end: 120)], start: 100, end: 200, words: 12)
    XCTAssertEqual(text.split(separator: " ").count, 12)
    let none = ChapterMaker.openingText(
      lines: talk, ads: [(start: 100, end: 200)], start: 100, end: 200, words: 12)
    XCTAssertEqual(none, "")
  }
}
