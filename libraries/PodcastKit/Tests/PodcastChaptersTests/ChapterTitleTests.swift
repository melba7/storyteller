import XCTest

@testable import PodcastChapters

final class ChapterTitleTests: XCTestCase {
  func testTheFirstSentenceIsTheTitle() {
    XCTAssertEqual(
      ChapterTitle.fallback(from: "We went to the market. Then it rained for hours."),
      "We went to the market")
  }

  func testLongSentencesAreCutAtEightWords() {
    XCTAssertEqual(
      ChapterTitle.fallback(
        from: "one two three four five six seven eight nine ten eleven"),
      "One two three four five six seven eight")
  }

  func testFillerAtTheStartIsDropped() {
    XCTAssertEqual(
      ChapterTitle.fallback(from: "So, um, well, okay and the plan was simple. Yes."),
      "The plan was simple")
    XCTAssertEqual(ChapterTitle.fallback(from: "Okay so let's begin"), "Let's begin")
  }

  func testOnlyFillerGivesNothing() {
    XCTAssertEqual(ChapterTitle.fallback(from: "So um well"), "")
    XCTAssertEqual(ChapterTitle.fallback(from: "   "), "")
  }

  func testTheFirstLetterIsCapitalisedAndTheRestKept() {
    XCTAssertEqual(ChapterTitle.fallback(from: "the iPhone launch"), "The iPhone launch")
  }

  func testTrailingPunctuationGoes() {
    XCTAssertEqual(ChapterTitle.fallback(from: "What a day, and then"), "What a day, and then")
    XCTAssertEqual(ChapterTitle.fallback(from: "Hello there,"), "Hello there")
    XCTAssertEqual(ChapterTitle.fallback(from: "Why though? Nobody knows."), "Why though")
  }

  func testNumbersWithDotsAreNotSentenceEnds() {
    XCTAssertEqual(ChapterTitle.fallback(from: "It cost 3.5 million dollars"), "It cost 3.5 million dollars")
  }

  func testLongTitlesAreCappedAtFiftyCharactersWithAnEllipsis() {
    let title = ChapterTitle.fallback(
      from: "extraordinarily internationalisation misunderstandings notwithstanding overwhelming")
    XCTAssertLessThanOrEqual(title.count, ChapterTitle.maxLength)
    XCTAssertTrue(title.hasSuffix("…"))
  }

  func testAnAnswerIsMadeIntoOneCleanLine() {
    XCTAssertEqual(ChapterTitle.clean("\"The Long Road\""), "The Long Road")
    XCTAssertEqual(ChapterTitle.clean("“Rain on the roof”\nBecause it fits"), "Rain on the roof")
    XCTAssertEqual(ChapterTitle.clean("\n\n  Plain title.  \n"), "Plain title")
    XCTAssertEqual(ChapterTitle.clean("Title: Moving house"), "Moving house")
  }

  func testAnEmptyOrBlankAnswerGivesNil() {
    XCTAssertNil(ChapterTitle.clean(""))
    XCTAssertNil(ChapterTitle.clean(" \n \"\" "))
  }

  func testALongAnswerIsCapped() {
    let answer = ChapterTitle.clean(String(repeating: "x", count: 90))
    XCTAssertEqual(answer?.count, ChapterTitle.maxLength)
    XCTAssertEqual(answer?.last, "…")
  }
}
