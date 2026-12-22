import XCTest

@testable import PodcastFeed

final class FeedParserTests: XCTestCase {
  private func feed(_ items: String, channelExtra: String = "") -> Data {
    Data(
      """
      <?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"
           xmlns:content="http://purl.org/rss/1.0/modules/content/"
           xmlns:podcast="https://podcastindex.org/namespace/1.0">
        <channel>
          <title>The Test Show</title>
          \(channelExtra)
          \(items)
        </channel>
      </rss>
      """.utf8)
  }

  private func item(_ inner: String) -> String {
    "<item>\(inner)<enclosure url=\"https://cdn.example.com/a.mp3\" length=\"123\" type=\"audio/mpeg\"/></item>"
  }

  // MARK: Show

  func testReadsTheShowWithItunesTags() throws {
    let data = feed(
      "",
      channelExtra: """
        <link>https://example.com/show</link>
        <language>en-us</language>
        <description>Plain &amp; simple.</description>
        <itunes:author>Ada Host</itunes:author>
        <itunes:image href="https://example.com/art.jpg"/>
        """)
    let parsed = try FeedParser.parse(data)
    XCTAssertEqual(parsed.title, "The Test Show")
    XCTAssertEqual(parsed.author, "Ada Host")
    XCTAssertEqual(parsed.description, "Plain & simple.")
    XCTAssertEqual(parsed.imageURL, URL(string: "https://example.com/art.jpg"))
    XCTAssertEqual(parsed.link, URL(string: "https://example.com/show"))
    XCTAssertEqual(parsed.language, "en-us")
    XCTAssertTrue(parsed.episodes.isEmpty)
  }

  func testFallsBackToTheImageElementAndSummary() throws {
    let data = feed(
      "",
      channelExtra: """
        <image><url>https://example.com/plain.png</url><title>x</title></image>
        <itunes:summary>From the summary.</itunes:summary>
        """)
    let parsed = try FeedParser.parse(data)
    XCTAssertEqual(parsed.imageURL, URL(string: "https://example.com/plain.png"))
    XCTAssertEqual(parsed.description, "From the summary.")
    XCTAssertNil(parsed.author)
  }

  func testTheShowsNamesAreReadLikeAnEpisodesTitle() throws {
    let data = Data(
      """
      <rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"
           xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>
        <title><![CDATA[Tom &amp; Jerry&#039;s
           <b>Show</b>]]></title>
        <itunes:author><![CDATA[Ada &amp; Ben]]></itunes:author>
        <podcast:person><![CDATA[Zo&euml; O&rsquo;Neil]]></podcast:person>
        <podcast:funding url="https://example.com/give"><![CDATA[Give &amp; help]]></podcast:funding>
        \(item("<title>One\n   two &amp;amp; three</title>"))
      </channel></rss>
      """.utf8)
    let parsed = try FeedParser.parse(data)
    XCTAssertEqual(parsed.title, "Tom & Jerry's Show")
    XCTAssertEqual(parsed.author, "Ada & Ben")
    XCTAssertEqual(parsed.people.map(\.name), ["Zoë O’Neil"])
    XCTAssertEqual(parsed.funding.map(\.label), ["Give & help"])
    XCTAssertEqual(parsed.episodes.first?.title, "One two & three")
  }

  // MARK: Categories

  /// Sample channel tags as feeds write them: a nested category, several, and none.
  func testReadsANestedCategoryAsTopAndSub() throws {
    let data = feed(
      "",
      channelExtra: """
        <itunes:category text="Business">
          <itunes:category text="Investing"/>
        </itunes:category>
        """)
    XCTAssertEqual(try FeedParser.parse(data).categories, ["Business", "Business › Investing"])
  }

  func testReadsSeveralCategoriesTopLevelFirst() throws {
    let data = feed(
      "",
      channelExtra: """
        <itunes:category text="Society &amp; Culture">
          <itunes:category text="History"/>
          <itunes:category text="Documentary"/>
        </itunes:category>
        <itunes:category text="Comedy"/>
        <itunes:category text="Comedy"/>
        """)
    XCTAssertEqual(
      try FeedParser.parse(data).categories,
      ["Society & Culture", "Comedy", "Society & Culture › History", "Society & Culture › Documentary"])
  }

  func testAFeedWithoutCategoriesHasNone() throws {
    XCTAssertEqual(try FeedParser.parse(feed("")).categories, [])
  }

  func testIgnoresCategoriesWithoutTextAndEpisodeCategories() throws {
    let data = feed(
      item("<title>One</title><itunes:category text=\"Sports\"/>"),
      channelExtra: "<itunes:category/><category>Plain</category>")
    XCTAssertEqual(try FeedParser.parse(data).categories, [])
  }

  // MARK: Episodes

  func testReadsAnEpisodeWithItunesTags() throws {
    let data = feed(
      """
      <item>
        <title>Episode One</title>
        <guid isPermaLink="false">abc-123</guid>
        <pubDate>Mon, 02 Jan 2023 10:30:00 +0000</pubDate>
        <itunes:duration>01:02:03</itunes:duration>
        <itunes:season>2</itunes:season>
        <itunes:episode>5</itunes:episode>
        <itunes:image href="https://example.com/ep.jpg"/>
        <description>Short notes.</description>
        <enclosure url="https://cdn.example.com/one.mp3" length="4567" type="audio/mpeg"/>
      </item>
      """)
    let episode = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertEqual(episode.guid, "abc-123")
    XCTAssertEqual(episode.title, "Episode One")
    XCTAssertEqual(episode.published, Date(timeIntervalSince1970: 1_672_655_400))
    XCTAssertEqual(episode.durationSeconds, 3723)
    XCTAssertEqual(episode.season, 2)
    XCTAssertEqual(episode.number, 5)
    XCTAssertEqual(episode.imageURL, URL(string: "https://example.com/ep.jpg"))
    XCTAssertEqual(episode.notes, "Short notes.")
    XCTAssertEqual(episode.audioURL, URL(string: "https://cdn.example.com/one.mp3"))
    XCTAssertEqual(episode.audioType, "audio/mpeg")
    XCTAssertEqual(episode.audioBytes, 4567)
  }

  func testReadsEveryTranscriptTag() throws {
    let data = feed(
      item(
        """
        <guid>t1</guid>
        <podcast:transcript url="https://cdn.example.com/t1.json" type="application/json" language="en"/>
        <podcast:transcript url="https://cdn.example.com/t1.vtt" type="Text/VTT" rel="captions"/>
        <podcast:transcript url="https://cdn.example.com/t1.srt" type="application/x-subrip"/>
        <podcast:transcript url="ftp://cdn.example.com/t1.txt" type="text/plain"/>
        <podcast:transcript type="text/html"/>
        """) + item("<guid>t2</guid>"),
      channelExtra: "")
    let episodes = try FeedParser.parse(data).episodes
    XCTAssertEqual(
      episodes[0].transcripts,
      [
        FeedTranscript(
          url: URL(string: "https://cdn.example.com/t1.json")!, type: "application/json",
          language: "en"),
        FeedTranscript(
          url: URL(string: "https://cdn.example.com/t1.vtt")!, type: "text/vtt", rel: "captions"),
        FeedTranscript(url: URL(string: "https://cdn.example.com/t1.srt")!, type: "application/x-subrip"),
      ])
    XCTAssertEqual(episodes[1].transcripts, [])
  }

  func testReadsTheChaptersTag() throws {
    let data = feed(
      item(
        """
        <guid>c1</guid>
        <podcast:chapters url="https://cdn.example.com/c1.json" type="application/json+chapters"/>
        <podcast:chapters url="https://cdn.example.com/other.json" type="application/json+chapters"/>
        """)
        + item(
          "<guid>c2</guid><podcast:chapters url=\"https://cdn.example.com/c2.json\"/>")
        + item("<guid>c3</guid><podcast:chapters url=\"https://cdn.example.com/c3.srt\" type=\"application/x-subrip\"/>")
        + item("<guid>c4</guid><podcast:chapters url=\"ftp://cdn.example.com/c4.json\" type=\"application/json+chapters\"/>")
        + item("<guid>c5</guid>"),
      channelExtra: "")
    let episodes = try FeedParser.parse(data).episodes
    XCTAssertEqual(episodes[0].chaptersURL, URL(string: "https://cdn.example.com/c1.json"))
    XCTAssertEqual(episodes[1].chaptersURL, URL(string: "https://cdn.example.com/c2.json"))
    XCTAssertNil(episodes[2].chaptersURL)
    XCTAssertNil(episodes[3].chaptersURL)
    XCTAssertNil(episodes[4].chaptersURL)
  }

  func testKeepsTheFeedOrder() throws {
    let data = feed(
      item("<title>A</title><guid>1</guid>") + item("<title>B</title><guid>2</guid>"))
    XCTAssertEqual(try FeedParser.parse(data).episodes.map(\.title), ["A", "B"])
  }

  func testUsesTheAudioURLWhenThereIsNoGuid() throws {
    let data = feed(item("<title>No guid</title>"))
    let episode = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertEqual(episode.guid, "https://cdn.example.com/a.mp3")
  }

  func testUsesTheAudioURLWhenTheGuidIsEmpty() throws {
    let data = feed(item("<title>Blank</title><guid>  </guid>"))
    let episode = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertEqual(episode.guid, "https://cdn.example.com/a.mp3")
  }

  func testSkipsAnItemWithoutAnAudioEnclosure() throws {
    let data = feed(
      """
      <item><title>Text only</title><guid>t</guid></item>
      <item><title>Picture</title><guid>p</guid>
        <enclosure url="https://example.com/a.jpg" length="1" type="image/jpeg"/></item>
      \(item("<title>Audio</title><guid>a</guid>"))
      """)
    XCTAssertEqual(try FeedParser.parse(data).episodes.map(\.title), ["Audio"])
  }

  func testAcceptsAnEnclosureWithoutATypeWhenItLooksLikeAudio() throws {
    let data = feed(
      """
      <item><title>Untyped</title>
        <enclosure url="https://example.com/ep.m4a?x=1" length="0"/></item>
      """)
    let episode = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertEqual(episode.audioURL, URL(string: "https://example.com/ep.m4a?x=1"))
    XCTAssertEqual(episode.audioBytes, nil)
  }

  func testAcceptsAnAudioFileWithAnOddType() throws {
    let data = feed(
      """
      <item><title>Plain</title><guid>a</guid>
        <enclosure url="https://example.com/a.mp3" length="1" type="mp3"/></item>
      <item><title>Old</title><guid>b</guid>
        <enclosure url="https://example.com/b.mp3" length="1" type="application/x-mp3"/></item>
      <item><title>Labelled video</title><guid>c</guid>
        <enclosure url="https://example.com/c.m4a" length="1" type="video/mp4"/></item>
      <item><title>Real video</title><guid>d</guid>
        <enclosure url="https://example.com/d.mp4" length="1" type="video/mp4"/></item>
      """)
    let episodes = try FeedParser.parse(data).episodes
    XCTAssertEqual(episodes.map(\.title), ["Plain", "Old", "Labelled video"])
    // The type kept is the file's, so a download is named and played as audio.
    XCTAssertEqual(episodes.map(\.audioType), ["audio/mpeg", "audio/mpeg", "audio/x-m4a"])
  }

  func testEpisodeWithoutATitleStillGetsOne() throws {
    let episode = try XCTUnwrap(
      try FeedParser.parse(feed(item("<guid>x</guid>"))).episodes.first)
    XCTAssertEqual(episode.title, "Untitled episode")
  }

  func testBadNumbersAreLeftOut() throws {
    let data = feed(
      item("<guid>x</guid><itunes:season>two</itunes:season><itunes:episode></itunes:episode>"))
    let episode = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertNil(episode.season)
    XCTAssertNil(episode.number)
  }

  // MARK: Durations

  func testDurationFormats() {
    XCTAssertEqual(FeedParser.parseDuration("01:02:03"), 3723)
    XCTAssertEqual(FeedParser.parseDuration("1:02:03"), 3723)
    XCTAssertEqual(FeedParser.parseDuration("42:10"), 2530)
    XCTAssertEqual(FeedParser.parseDuration("3600"), 3600)
    XCTAssertEqual(FeedParser.parseDuration(" 1234.5 "), 1234.5)
    XCTAssertEqual(FeedParser.parseDuration("00:00:12.5"), 12.5)
  }

  func testBadDurationsAreNil() {
    XCTAssertNil(FeedParser.parseDuration(""))
    XCTAssertNil(FeedParser.parseDuration("soon"))
    XCTAssertNil(FeedParser.parseDuration("1:2:3:4"))
    XCTAssertNil(FeedParser.parseDuration("-5"))
    XCTAssertNil(FeedParser.parseDuration("12:xx"))
  }

  /// Some hosts write a length of zero when they did not measure the file. That is no length.
  func testAZeroDurationIsNil() throws {
    for text in ["0", "0:00", "00:00", "00:00:00", "0.0", " 0 "] {
      XCTAssertNil(FeedParser.parseDuration(text), text)
    }
    let data = feed(item("<guid>z</guid><itunes:duration>00:00:00</itunes:duration>"))
    let episode = try XCTUnwrap(try FeedParser.parse(data).episodes.first)
    XCTAssertNil(episode.durationSeconds)
  }

  func testDurationInAnItem() throws {
    for (text, seconds) in [("10:00", 600.0), ("90", 90.0), ("1:00:00", 3600.0)] {
      let data = feed(item("<guid>d</guid><itunes:duration>\(text)</itunes:duration>"))
      XCTAssertEqual(try FeedParser.parse(data).episodes.first?.durationSeconds, seconds)
    }
  }

  // MARK: Dates

  func testDateVariants() {
    let base = 1_672_655_400.0  // 2023-01-02 10:30:00 UTC
    let cases: [(String, Double?)] = [
      ("Mon, 02 Jan 2023 10:30:00 +0000", base),
      ("Mon, 02 Jan 2023 10:30:00 GMT", base),
      ("Mon, 02 Jan 2023 10:30:00 UT", base),
      ("Mon, 02 Jan 2023 05:30:00 EST", base),
      ("Mon, 02 Jan 2023 02:30:00 PST", base),
      ("Sun, 01 Jan 2023 23:30:00 PST", base - 3 * 3600),
      ("Mon, 02 Jan 2023 12:30:00 +0200", base),
      ("Mon, 02 Jan 2023 10:30 +0000", base),
      ("02 Jan 2023 10:30:00 +0000", base),
      ("Mon, 2 Jan 2023 10:30:00 +0000", base),
      ("Mon, 02 Jan 23 10:30:00 +0000", base),
      ("Mon, 02 Jan 2023 10:30:00 +02:00", base - 2 * 3600),
      ("2023-01-02T10:30:00Z", base),
      ("  Mon, 02 Jan 2023 10:30:00 +0000  ", base),
      ("sometime last week", nil),
      ("", nil),
    ]
    for (text, expected) in cases {
      let got = FeedParser.parseDate(text)?.timeIntervalSince1970
      if let expected {
        XCTAssertEqual(got, expected, "for \(text)")
      } else {
        XCTAssertNil(got, "for \(text)")
      }
    }
  }

  // MARK: Notes

  func testNotesStripHTMLAndDecodeEntities() throws {
    let data = feed(
      item(
        """
        <guid>n</guid>
        <description><![CDATA[<p>Hello <b>there</b> &amp; welcome&nbsp;back.</p><p>Second&#33; &#x41; &quot;q&quot; &lt;3</p><ul><li>One</li><li>Two</li></ul>Line<br/>break<br>again]]></description>
        """))
    let notes = try XCTUnwrap(try FeedParser.parse(data).episodes.first?.notes)
    XCTAssertEqual(
      notes,
      "Hello there & welcome back.\nSecond! A \"q\" <3\nOne\nTwo\nLine\nbreak\nagain")
  }

  func testNotesReadLettersWithAccents() {
    XCTAssertEqual(
      FeedParser.plainText(
        "Caf&eacute; &Uuml;ber El Ni&ntilde;o &szlig; &yuml; 20&deg; &frac12; &bdquo;hi&ldquo; &rarr;"),
      "Café Über El Niño ß ÿ 20° ½ „hi“ →")
  }

  func testNotesKeepTheirLinks() throws {
    let data = feed(
      item(
        """
        <guid>l</guid>
        <description><![CDATA[<p>Read <a class="x" href="https://example.com/a?b=1&amp;c=2">the <b>new</b>
        story</a> or <a href='https://example.com/plain'>https://example.com/plain</a>.</p>
        <A HREF=http://example.com/up>UP</A>, <a href="https://example.com/x_(y) z">[1] &eacute;</a>,
        <a href="mailto:a@example.com">write</a>, <a name="here">here</a>,
        <a href="https://example.com/i"><img src="https://example.com/i.png"/></a>end]]></description>
        """))
    let notes = try XCTUnwrap(try FeedParser.parse(data).episodes.first?.notes)
    XCTAssertEqual(
      notes,
      """
      Read [the new story](https://example.com/a?b=1&c=2) or https://example.com/plain.

      [UP](http://example.com/up), [[1] é](https://example.com/x_%28y%29%20z),
      write, here,
      end
      """)
  }

  func testAnOddLinkInTheNotesLeavesItsWords() {
    // Never ended, a bracket without its partner, no address, an address that isn't one.
    XCTAssertEqual(
      FeedParser.notesText("a <a href=\"https://x.com\">b\nc<br>d"), "a b\nc\nd")
    XCTAssertEqual(FeedParser.notesText("<a href=\"https://x.com\">a ] b</a> c"), "a ] b c")
    XCTAssertEqual(FeedParser.notesText("<a>a</a> <a href=\"https://\">b</a>"), "a b")
    XCTAssertEqual(FeedParser.notesText("<abbr title=\"x\">a</abbr> <a href=\"#top\">b</a>"), "a b")
    // One link inside another ends it.
    XCTAssertEqual(
      FeedParser.notesText("<a href=\"https://x.com\">a <a href=\"HTTPS://y.com\">b</a> c</a>"),
      "[a](https://x.com) [b](https://y.com) c")
  }

  func testALinkOverSeveralLinesKeepsThem() {
    XCTAssertEqual(
      FeedParser.notesText(
        "<a href=\"https://x.com\"><h3>The story</h3>\n<p>All of it</p></a><p>Next</p>"),
      "[The story](https://x.com)\n[All of it](https://x.com)\nNext")
  }

  func testNotesCollapseBlankLines() {
    XCTAssertEqual(
      FeedParser.plainText("<p>One</p>\n\n\n<p></p><p></p><p>Two</p>"), "One\n\nTwo")
  }

  func testNotesPreferContentEncoded() throws {
    let data = feed(
      item(
        """
        <guid>c</guid>
        <description>Short.</description>
        <content:encoded><![CDATA[<p>The <i>full</i> notes.</p>]]></content:encoded>
        """))
    XCTAssertEqual(try FeedParser.parse(data).episodes.first?.notes, "The full notes.")
  }

  func testNotesFallBackToTheSummary() throws {
    let data = feed(item("<guid>s</guid><itunes:summary>Summary text.</itunes:summary>"))
    XCTAssertEqual(try FeedParser.parse(data).episodes.first?.notes, "Summary text.")
  }

  func testUnknownEntitiesAreKept() {
    XCTAssertEqual(FeedParser.plainText("a &madeup; b &#99999999999; c"), "a &madeup; b &#99999999999; c")
  }

  // MARK: Not a feed

  func testAnHTMLPageIsNotAFeed() {
    let page = Data("<!DOCTYPE html><html><head><title>Hi</title></head><body><p>Hello</p></body></html>".utf8)
    XCTAssertThrowsError(try FeedParser.parse(page)) { error in
      XCTAssertEqual(error.localizedDescription, "This link isn't a podcast feed.")
    }
  }

  func testAnAtomFeedIsNotSupported() {
    let atom = Data(
      "<?xml version=\"1.0\"?><feed xmlns=\"http://www.w3.org/2005/Atom\"><title>x</title></feed>".utf8)
    XCTAssertThrowsError(try FeedParser.parse(atom)) { error in
      XCTAssertEqual(error.localizedDescription, "This link isn't a podcast feed.")
    }
  }

  func testEmptyDataIsNotAFeed() {
    XCTAssertThrowsError(try FeedParser.parse(Data())) { error in
      XCTAssertEqual(error.localizedDescription, "This link isn't a podcast feed.")
    }
  }

  func testBrokenXMLIsNotAFeed() {
    let broken = Data("<rss version=\"2.0\"><channel><title>Oops</title><item><title>x</item></channel>".utf8)
    XCTAssertThrowsError(try FeedParser.parse(broken)) { error in
      XCTAssertEqual(error.localizedDescription, "This link isn't a podcast feed.")
    }
  }

  func testAFeedWithoutAChannelIsNotAFeed() {
    let data = Data("<rss version=\"2.0\"></rss>".utf8)
    XCTAssertThrowsError(try FeedParser.parse(data))
  }
}
