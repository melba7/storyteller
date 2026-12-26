import XCTest

@testable import PodcastAds
@testable import PodcastTranscripts

/// `podcast-teach score` when the folder holds the ad reader, which needs some seconds for an
/// episode: a night's score has thousands of episodes to learn from and tests only a few.
final class AdScoreReaderTests: XCTestCase {
  private var folder: FolderWriter!

  override func setUpWithError() throws {
    folder = try FolderWriter()
    try AdNetTests.data.write(to: folder.url.appendingPathComponent(AdNet.fileName))
    try AdReaderFixture.data.write(to: folder.url.appendingPathComponent(AdReader.fileName))
  }
  override func tearDown() { folder.remove() }

  /// Talk in words the small reader knows, another one for each `seed`: a line every five seconds.
  private func talk(_ seed: UInt64, lines: Int) -> String {
    let words = ["river", "show", "the", "talk", "go", "is", "you", "a", "to", "rivers", "code", "percent"]
    var state = seed
    return (0..<lines).map { line in
      let said = (0..<10).map { _ -> String in
        state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
        return words[Int((state >> 33) % UInt64(words.count))]
      }
      let seconds = line * 5
      return String(format: "[%d:%02d:%02d.0] ", seconds / 3600, seconds / 60 % 60, seconds % 60)
        + said.joined(separator: " ")
    }.joined(separator: "\n") + "\n"
  }

  /// Puts episodes of these ids into the folder, the ones of `shelf` to be scored.
  private func fill(_ ids: [String], shelf: [String], lines: Int) throws {
    let list = ids.map { "{\"id\": \"\($0)\", \"feed\": \"f1\", \"show\": \"One\", \"title\": \"\($0)\"}" }
    try folder.write("episodes.json", "{\"version\": 1, \"episodes\": [\(list.joined(separator: ","))]}")
    try folder.write(
      "shelf.json", "{\"version\": 1, \"episodes\": [\(shelf.map { "\"\($0)\"" }.joined(separator: ","))]}")
    for (at, id) in ids.enumerated() {
      try folder.write("transcripts/\(id).txt", talk(UInt64(at + 1), lines: lines))
      try folder.write("labels/\(id).json", labelJSON(segmentJSON(start: "20", end: "60")))
    }
  }

  /// Runs the score and gives how many windows the reader read for it.
  private func windowsRead() throws -> Int {
    var used: AdReader?
    let code = AdScoreCommand.run(
      [folder.url.path, "--no-library"],
      loadReader: {
        used = AdReader.load(from: $0)
        return used
      }, out: { _ in }, err: { _ in })
    XCTAssertEqual(code, 0)
    return try XCTUnwrap(used).windowsRead
  }

  func testTheEpisodesThatOnlyTeachAreNotReadByTheReader() throws {
    try fill(["e1"], shelf: ["e1"], lines: 60)
    let alone = try windowsRead()
    XCTAssertGreaterThan(alone, 0)
    try fill(["e1", "e2", "e3"], shelf: ["e1"], lines: 60)
    XCTAssertEqual(try windowsRead(), alone)
  }

  func testEachScoredEpisodeIsReadOnceForAllRows() throws {
    let ids = ["e1", "e2", "e3"]
    try fill(ids, shelf: ids, lines: 400)
    var once = 0
    for id in ids {
      let reader = try XCTUnwrap(AdReader(data: AdReaderFixture.data))
      let text = try String(contentsOf: folder.url.appendingPathComponent("transcripts/\(id).txt"), encoding: .utf8)
      let lines = TeachingFolder.transcript(fromText: text, duration: nil).lines
      _ = reader.scores(lines: AdChunker.number(lines), name: "One", duration: nil)
      once += reader.windowsRead
    }
    XCTAssertGreaterThan(once, 500, "more than the reader keeps by itself")
    // The first look at an episode ends in the middle of a window, so a few are read twice.
    XCTAssertLessThan(try windowsRead(), once + 10 * ids.count)
  }
}
