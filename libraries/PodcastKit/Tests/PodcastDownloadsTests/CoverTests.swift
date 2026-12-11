import XCTest

@testable import PodcastDownloads

final class CoverTests: XCTestCase {
  private var root: URL!
  private let sha = String(repeating: "ab", count: 32)

  override func setUpWithError() throws {
    root = FileManager.default.temporaryDirectory.appendingPathComponent(
      "covers-\(UUID().uuidString)", isDirectory: true)
  }

  override func tearDown() {
    try? FileManager.default.removeItem(at: root)
  }

  private func finish(_ store: DownloadStore, _ id: String) throws {
    try store.put(
      DownloadEntry(episodeId: id, url: "https://cdn.example.com/\(id).mp3", fileExtension: "mp3",
        state: .queued))
    let temp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try Data(repeating: 1, count: 5).write(to: temp)
    let staged = try store.stage(temp, episodeId: id)
    try store.install(
      episodeId: id, staged: staged, sha256: sha, fileExtension: "mp3", bytes: 5)
  }

  // MARK: The size

  func testALargePictureShrinksToTheLongestSideKeepingItsShape() throws {
    let size = try XCTUnwrap(CoverSize.scaled(width: 3000, height: 1500))
    XCTAssertEqual(size.width, 600)
    XCTAssertEqual(size.height, 300)
    let tall = try XCTUnwrap(CoverSize.scaled(width: 1000, height: 3000))
    XCTAssertEqual(tall.width, 200)
    XCTAssertEqual(tall.height, 600)
  }

  func testASmallPictureIsNeverEnlarged() throws {
    let size = try XCTUnwrap(CoverSize.scaled(width: 300, height: 200))
    XCTAssertEqual(size.width, 300)
    XCTAssertEqual(size.height, 200)
    let exact = try XCTUnwrap(CoverSize.scaled(width: 600, height: 600))
    XCTAssertEqual(exact.width, 600)
  }

  func testAVeryThinPictureNeverGetsASideOfZero() throws {
    let size = try XCTUnwrap(CoverSize.scaled(width: 10_000, height: 3))
    XCTAssertEqual(size.width, 600)
    XCTAssertEqual(size.height, 1)
  }

  func testAPictureWithNoSizeGivesNothing() {
    XCTAssertNil(CoverSize.scaled(width: 0, height: 100))
    XCTAssertNil(CoverSize.scaled(width: 100, height: -5))
    XCTAssertNil(CoverSize.scaled(width: .nan, height: 100))
    XCTAssertNil(CoverSize.scaled(width: .infinity, height: 100))
  }

  // MARK: The file

  func testACoverIsKeptBesideTheDownloadAndGoesWithIt() throws {
    let store = try DownloadStore(root: root)
    try finish(store, "a")
    XCTAssertNil(store.coverFile(for: "a"))
    XCTAssertTrue(store.saveCover(Data([1, 2, 3]), for: "a"))
    let cover = try XCTUnwrap(store.coverFile(for: "a"))
    XCTAssertEqual(cover.lastPathComponent, "cover.jpg")
    XCTAssertEqual(
      cover.deletingLastPathComponent().path, try store.folder(for: "a").path)
    XCTAssertEqual(try Data(contentsOf: cover), Data([1, 2, 3]))
    // The audio is still the one the index names, and the sum is the audio's bytes.
    XCTAssertEqual(store.localFile(for: "a")?.lastPathComponent, "\(sha).mp3")
    XCTAssertEqual(store.storageUsed(), 5)
    try store.delete(episodeId: "a")
    XCTAssertNil(store.coverFile(for: "a"))
    XCTAssertFalse(store.hasFolder(for: "a"))
  }

  func testAnEpisodeWithNoFolderGetsNoCoverAndNoFolderIsMade() throws {
    let store = try DownloadStore(root: root)
    XCTAssertFalse(store.saveCover(Data([1]), for: "nothing"))
    XCTAssertFalse(store.hasFolder(for: "nothing"))
    try store.put(
      DownloadEntry(episodeId: "b", url: "https://x.test/b.mp3", fileExtension: "mp3",
        state: .downloading(bytes: 1, expected: 10)))
    XCTAssertFalse(store.saveCover(Data([1]), for: "b"))
    XCTAssertFalse(store.hasFolder(for: "b"))
  }

  func testAnUnsafeIdAndEmptyDataKeepNothing() throws {
    let store = try DownloadStore(root: root)
    try finish(store, "a")
    XCTAssertFalse(store.saveCover(Data([1]), for: "../a"))
    XCTAssertFalse(store.saveCover(Data(), for: "a"))
    XCTAssertNil(store.coverFile(for: "a"))
  }

  func testFilingANewFileForTheEpisodeRemovesTheOldCover() throws {
    let store = try DownloadStore(root: root)
    try finish(store, "a")
    store.saveCover(Data([9]), for: "a")
    try finish(store, "a")
    XCTAssertNil(store.coverFile(for: "a"))
  }

  // MARK: Where the picture is

  func testTheAddressIsKeptAcrossARestartAndTheNewestWins() throws {
    let file = root.appendingPathComponent(EpisodeCovers.fileName)
    let covers = EpisodeCovers(url: file)
    covers.remember("https://x.test/a.jpg", for: "a")
    covers.remember(nil, for: "a")
    covers.remember("", for: "a")
    XCTAssertEqual(covers.address(for: "a"), "https://x.test/a.jpg")
    covers.remember("https://x.test/a2.jpg", for: "a")
    let reopened = EpisodeCovers(url: file)
    XCTAssertEqual(reopened.address(for: "a"), "https://x.test/a2.jpg")
    XCTAssertNil(reopened.address(for: "zzz"))
    XCTAssertEqual(reopened.count, 1)
  }

  func testOnlyTheNewestAddressesAreKept() {
    let covers = EpisodeCovers(url: root.appendingPathComponent(EpisodeCovers.fileName))
    for number in 0..<(EpisodeCovers.most + 5) {
      covers.remember("https://x.test/\(number).jpg", for: "e\(number)")
    }
    XCTAssertEqual(covers.count, EpisodeCovers.most)
    XCTAssertNil(covers.address(for: "e0"))
    XCTAssertNotNil(covers.address(for: "e\(EpisodeCovers.most + 4)"))
  }
}
