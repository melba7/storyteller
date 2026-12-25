import XCTest

@testable import PodcastAds

/// The memory of what was said, on disk: kept between launches, never too old or too big, and never
/// the episode's own words.
final class SaidShelfTests: XCTestCase {
  private var folder = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent(UUID().uuidString)
  private let start = Date(timeIntervalSince1970: 1_800_000_000)

  override func tearDown() {
    try? FileManager.default.removeItem(at: folder)
  }

  private func lines(_ name: String, words: Int = 40) -> [String] {
    [(0..<words).map { "\(name)\($0)" }.joined(separator: " ")]
  }

  private func day(_ number: Double) -> Date { start.addingTimeInterval(number * 86400) }

  /// Whether the memory knows the words of an episode by this name when it is asked for `episode`.
  private func knows(_ shelf: SaidShelf, _ name: String, in episode: String = "new") -> Bool {
    shelf.said(before: episode).facts(of: lines(name) + lines("else"), show: nil)[0] == 1
  }

  func testWhatWasSaidIsKeptForTheNextLaunch() throws {
    let shelf = SaidShelf(folder: folder)
    XCTAssertEqual(shelf.said(before: "a").episodes, [])
    XCTAssertFalse(shelf.has("a"))
    shelf.remember("a", show: "boat", lines: lines("a"), now: start)
    shelf.remember("https://tea.example/b?c=1", show: "tea", lines: lines("b"), now: start)
    for shelf in [shelf, SaidShelf(folder: folder)] {
      XCTAssertTrue(shelf.has("a"))
      XCTAssertTrue(knows(shelf, "a"))
      XCTAssertTrue(knows(shelf, "b"))
      XCTAssertEqual(Set(shelf.said(before: "new").episodes.map(\.show)), ["boat", "tea"])
    }
    let files = try FileManager.default.contentsOfDirectory(atPath: folder.path)
    XCTAssertEqual(files.count, 2)
    XCTAssertFalse(files.contains { $0.contains("tea") }, "a file's name tells nothing")
  }

  func testAnEpisodesOwnWordsAreNoSign() {
    let shelf = SaidShelf(folder: folder)
    shelf.remember("a", show: "boat", lines: lines("a"), now: start)
    XCTAssertFalse(knows(shelf, "a", in: "a"))
    XCTAssertTrue(knows(shelf, "a", in: "b"))
  }

  func testTheFirstTimeCounts() {
    let shelf = SaidShelf(folder: folder)
    shelf.remember("a", show: "boat", lines: lines("a"), now: day(0))
    shelf.remember("a", show: "boat", lines: lines("other"), now: day(29))
    XCTAssertTrue(knows(shelf, "a"))
    XCTAssertFalse(knows(shelf, "other"))
    // It was first heard more than thirty days before this one.
    shelf.remember("b", show: "boat", lines: lines("b"), now: day(30.5))
    XCTAssertFalse(shelf.has("a"))
    XCTAssertTrue(shelf.has("b"))
    XCTAssertFalse(SaidShelf(folder: folder).has("a"), "its file is gone too")
  }

  func testTheOldestGoWhenItIsTooBig() {
    // An episode of 40 words has 34 passages, 272 bytes.
    let shelf = SaidShelf(folder: folder, mostBytes: 600)
    for (at, name) in ["c", "a", "b"].enumerated() {
      shelf.remember(name, show: "boat", lines: lines(name), now: day(Double(at)))
    }
    XCTAssertEqual(["a", "b", "c"].map(shelf.has), [true, true, false])
    XCTAssertEqual(["a", "b", "c"].map(SaidShelf(folder: folder).has), [true, true, false])
  }

  func testADamagedFileIsAnEpisodeThatIsNotRemembered() throws {
    let shelf = SaidShelf(folder: folder)
    shelf.remember("a", show: "boat", lines: lines("a"), now: start)
    shelf.remember("b", show: "boat", lines: lines("b"), now: start)
    let files = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
    let hurt = try XCTUnwrap(files.first)
    try Data(contentsOf: hurt).dropLast(3).write(to: hurt)
    try Data("nothing".utf8).write(to: folder.appendingPathComponent("1f.said"))
    try Data("nothing".utf8).write(to: folder.appendingPathComponent("notes.txt"))
    let next = SaidShelf(folder: folder)
    XCTAssertEqual(next.said(before: "new").episodes.count, 1)
    let gone = next.has("a") ? "b" : "a"
    next.remember(gone, show: "boat", lines: lines(gone), now: start)
    XCTAssertTrue(knows(next, "a") && knows(next, "b"))
  }

  func testAnEpisodeOfFewWordsIsNotKept() {
    let shelf = SaidShelf(folder: folder)
    shelf.remember("a", show: "boat", lines: ["Six words are not enough here."], now: start)
    XCTAssertFalse(shelf.has("a"))
    XCTAssertFalse(FileManager.default.fileExists(atPath: folder.path))
  }
}
