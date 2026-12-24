import XCTest

@testable import PodcastAds

/// The ad net and the ad reader among the files the Mac teaches the phone with.
final class TeachingFilesNetTests: XCTestCase {
  private var root: URL!
  private var folder: URL!
  override func setUpWithError() throws {
    root = try temporaryFolder()
    // A folder that does not exist yet: the install makes it.
    folder = root.appendingPathComponent("taught", isDirectory: true)
  }
  override func tearDown() { try? FileManager.default.removeItem(at: root) }

  /// The file as it was copied from the linked folder.
  private func copied(_ data: Data) throws -> URL {
    let file = root.appendingPathComponent("copy.bin")
    try data.write(to: file)
    return file
  }

  func testWithNoNetTheWordModelAndTheRulesFindTheAds() {
    XCTAssertNil(TeachingFiles().net)
    XCTAssertNil(TeachingFiles.load(folder: folder).local.net)
  }

  func testAnInstalledNetFindsTheAds() throws {
    let file = try copied(AdNetTests.data)
    XCTAssertTrue(TeachingFiles.install(name: AdNet.fileName, file: file, folder: folder))
    XCTAssertFalse(FileManager.default.fileExists(atPath: file.path), "the copy was moved")
    let feed = AdNetFixture.feeds[1]
    let files = TeachingFiles.load(folder: folder, shows: [FeedKey.key(feed): "show-7"])
    let net = try XCTUnwrap(files.local.net)
    let known = net.scores(lines: AdNetTests.lines, show: "show-7", duration: AdNetFixture.length)
    XCTAssertEqual(known[0][0], AdNetFixture.scores[0][0], accuracy: 0.002)
  }

  func testANewNetTakesThePlaceOfTheOldOne() throws {
    XCTAssertTrue(TeachingFiles.install(name: AdNet.fileName, file: try copied(AdNetTests.data), folder: folder))
    let old = try XCTUnwrap(TeachingFiles.load(folder: folder).net)
    var newer = AdNetTests.data
    let from = Data("\"episodes\":12".utf8)
    newer.replaceSubrange(try XCTUnwrap(newer.range(of: from)), with: Data("\"episodes\":13".utf8))
    XCTAssertTrue(TeachingFiles.install(name: AdNet.fileName, file: try copied(newer), folder: folder))
    XCTAssertEqual(TeachingFiles.load(folder: folder).net?.info.episodes, 13)
    // Whoever still holds the old one can go on with it.
    XCTAssertEqual(old.scores(lines: AdNetTests.lines, show: nil, duration: nil).count, 11)
  }

  func testADamagedNetIsRefusedAndTheOldOneStays() throws {
    XCTAssertTrue(TeachingFiles.install(name: AdNet.fileName, file: try copied(AdNetTests.data), folder: folder))
    let broken = try copied(AdNetTests.data.dropLast(3))
    XCTAssertFalse(TeachingFiles.install(name: AdNet.fileName, file: broken, folder: folder))
    XCTAssertNotNil(TeachingFiles.load(folder: folder).net)
    XCTAssertFalse(TeachingFiles.install(
        name: AdNet.fileName, file: root.appendingPathComponent("none"), folder: folder))
  }

  func testTheNetIsNotTakenAsText() {
    XCTAssertFalse(TeachingFiles.install(name: AdNet.fileName, data: AdNetTests.data, folder: folder))
  }

  // MARK: The reader

  func testTheReaderSpeaksBesideTheNet() throws {
    XCTAssertTrue(
      TeachingFiles.install(name: AdReader.fileName, file: try copied(AdReaderFixture.data), folder: folder))
    XCTAssertNil(TeachingFiles.load(folder: folder).local.net, "it does not speak alone")
    XCTAssertTrue(TeachingFiles.install(name: AdNet.fileName, file: try copied(AdNetTests.data), folder: folder))
    let files = TeachingFiles.load(folder: folder, names: { $0 == "show-7" ? "The River Show" : nil })
    XCTAssertNotNil(files.local.net?.reader)
    XCTAssertEqual(files.local.net?.nameOf("show-7"), "The River Show")
  }

  func testEachFileIsOnlyTakenUnderItsOwnName() throws {
    XCTAssertFalse(TeachingFiles.install(name: AdReader.fileName, file: try copied(AdNetTests.data), folder: folder))
    XCTAssertFalse(TeachingFiles.install(name: AdNet.fileName, file: try copied(AdReaderFixture.data), folder: folder))
    XCTAssertFalse(TeachingFiles.install(name: "other.bin", file: try copied(AdNetTests.data), folder: folder))
  }

  func testTheNumbersOfTheModelAreTheNets() throws {
    XCTAssertNil(TeachingFiles.modelInfo(in: folder))
    XCTAssertTrue(TeachingFiles.install(name: AdNet.fileName, file: try copied(AdNetTests.data), folder: folder))
    XCTAssertEqual(TeachingFiles.modelInfo(in: folder)?.episodes, 12)
  }
}
