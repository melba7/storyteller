// LOFI-FORK: the podcast feed reader's tests (see FORK.md).
import XCTest

@testable import PodcastFeed

/// Feeds that are not quite XML, which one stray character in one episode's notes is enough for.
final class FeedMendingTests: XCTestCase {
  private func feed(
    before: String = "", declaration: String = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
    title: String = "One", notes: String = "Hello.", query: String = ""
  ) -> String {
    """
    \(before)\(declaration)
    <rss version="2.0"><channel><title>Show</title><item><title>\(title)</title>
    <description>\(notes)</description>
    <enclosure url="https://cdn.example.com/a.mp3\(query)" type="audio/mpeg"/></item></channel></rss>
    """
  }

  private func episode(_ text: String) throws -> FeedEpisode {
    try XCTUnwrap(try FeedParser.parse(Data(text.utf8)).episodes.first)
  }

  func testABlankLineBeforeTheDeclaration() throws {
    XCTAssertEqual(try episode(feed(before: "\n\n ")).title, "One")
  }

  func testAControlCharacterInTheNotes() throws {
    XCTAssertEqual(try episode(feed(notes: "One\u{B}two\u{0}\u{1F}.")).notes, "Onetwo.")
    XCTAssertEqual(
      try episode(feed(notes: "<![CDATA[<p>One\u{8} & two</p>]]>")).notes, "One & two")
  }

  func testAnEntityOfHTMLOutsideCDATA() throws {
    let read = try episode(feed(title: "Beyonc&eacute;&nbsp;live", notes: "20&deg; &hellip;"))
    XCTAssertEqual(read.title, "Beyoncé live")
    XCTAssertEqual(read.notes, "20° …")
  }

  func testAnAmpersandThatStartsNothing() throws {
    let read = try episode(
      feed(title: "Q&A with R&D", notes: "A &amp; B &#38; C & D", query: "?a=1&b=2"))
    XCTAssertEqual(read.title, "Q&A with R&D")
    XCTAssertEqual(read.notes, "A & B & C & D")
    XCTAssertEqual(read.audioURL.absoluteString, "https://cdn.example.com/a.mp3?a=1&b=2")
  }

  func testANumberThatNamesNoCharacter() throws {
    XCTAssertEqual(try episode(feed(notes: "One&#11; two&#x1F;&#0;.")).notes, "One two.")
  }

  func testAByteThatIsNotUTF8() throws {
    var data = Data(feed(title: "Caf\u{e9}", notes: "It").utf8)
    // An apostrophe as Windows writes it, in the middle of a feed that is UTF-8 elsewhere.
    let place = try XCTUnwrap(data.range(of: Data("It</description>".utf8))).lowerBound + 2
    data.insert(0x92, at: place)
    let read = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertEqual(read.title, "Café")
    XCTAssertEqual(read.notes, "It\u{FFFD}")
  }

  func testAnotherEncodingKeepsItsLetters() throws {
    let text = feed(
      declaration: "<?xml version='1.0' encoding='ISO-8859-1'?>", title: "Q&A", notes: "Caf\u{e9}")
    let data = try XCTUnwrap(text.data(using: .isoLatin1))
    let read = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertEqual(read.title, "Q&A")
    XCTAssertEqual(read.notes, "Café")
  }

  func testAFeedThatIsCutOffIsStillNoFeed() {
    let whole = feed(notes: "Q&A")
    let cut = Data(whole.prefix(whole.count - 20).utf8)
    XCTAssertThrowsError(try FeedParser.parse(cut))
  }

  func testAGoodFeedHasNothingToMend() {
    let good = feed(notes: "A &amp; B &#233; &#xE9; <![CDATA[ & &nbsp; ]]>")
    XCTAssertNil(FeedParser.mended(Data(good.utf8)))
    XCTAssertNil(FeedParser.mended(Data()))
    XCTAssertNil(FeedParser.mended(Data("no tag".utf8)))
  }
}
