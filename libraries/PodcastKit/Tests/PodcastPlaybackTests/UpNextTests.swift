import XCTest

@testable import PodcastPlayback

final class UpNextTests: XCTestCase {
  private func item(_ id: String, position: Double = 0) -> QueueItem {
    QueueItem(
      id: id, url: "https://cdn.example.com/\(id).mp3", type: "audio/mpeg", title: "Episode \(id)",
      showTitle: "Show", artworkUrl: nil, duration: 600, position: position)
  }

  private func queue(_ ids: String...) -> UpNextQueue { UpNextQueue(items: ids.map { item($0) }) }

  private func ids(_ queue: UpNextQueue) -> [String] { queue.items.map(\.id) }

  // MARK: Adding

  func testPlayNextPutsAnEpisodeAtTheTopAndPlayLastAtTheBottom() {
    var q = queue("a", "b")
    q.add(item("n"), at: .next)
    q.add(item("l"), at: .last)
    XCTAssertEqual(ids(q), ["n", "a", "b", "l"])
  }

  func testAddingAnEpisodeAlreadyQueuedMovesItAndKeepsItOnce() {
    var q = queue("a", "b", "c")
    q.add(item("c"), at: .next)
    XCTAssertEqual(ids(q), ["c", "a", "b"])
    q.add(item("c"), at: .last)
    XCTAssertEqual(ids(q), ["a", "b", "c"])
  }

  func testAddingTakesTheNewDetailsOfAnEpisodeAlreadyQueued() {
    var q = queue("a", "b")
    q.add(item("b", position: 120), at: .last)
    XCTAssertEqual(q.items.last?.position, 120)
  }

  func testAddingACopyWithoutNotesKeepsTheNotesAndShowLinkOfTheQueuedItem() {
    var q = UpNextQueue(items: [
      QueueItem(
        id: "a", url: "u", title: "A", notes: "Brought to you by Acme", showLink: "https://a.test")
    ])
    q.add(item("a", position: 50), at: .next)
    XCTAssertEqual(q.items.first?.position, 50)
    XCTAssertEqual(q.items.first?.notes, "Brought to you by Acme")
    XCTAssertEqual(q.items.first?.showLink, "https://a.test")
  }

  func testAddingWithNewNotesReplacesTheOldOnes() {
    var q = UpNextQueue(items: [
      QueueItem(id: "a", url: "u", title: "A", notes: "old", showLink: "x")
    ])
    q.add(QueueItem(id: "a", url: "u", title: "A", notes: "new", showLink: "y"), at: .last)
    XCTAssertEqual(q.items.first?.notes, "new")
    XCTAssertEqual(q.items.first?.showLink, "y")
  }

  func testTheEpisodePlayingNowIsNotQueued() {
    var q = queue("a")
    q.add(item("p"), at: .next, playingId: "p")
    XCTAssertEqual(ids(q), ["a"])
  }

  func testAQueueBuiltWithRepeatsKeepsTheFirstOfEach() {
    XCTAssertEqual(ids(UpNextQueue(items: [item("a"), item("b"), item("a")])), ["a", "b"])
  }

  // MARK: Moving, removing, clearing

  func testMovingAnItem() {
    var q = queue("a", "b", "c", "d")
    q.move(from: 0, to: 2)
    XCTAssertEqual(ids(q), ["b", "c", "a", "d"])
    q.move(from: 3, to: 0)
    XCTAssertEqual(ids(q), ["d", "b", "c", "a"])
  }

  func testMovingOutsideTheListIsClampedAndAnEmptyQueueIsLeftAlone() {
    var q = queue("a", "b", "c")
    q.move(from: 1, to: 99)
    XCTAssertEqual(ids(q), ["a", "c", "b"])
    q.move(from: -4, to: 1)
    XCTAssertEqual(ids(q), ["c", "a", "b"])
    var empty = UpNextQueue()
    empty.move(from: 0, to: 1)
    XCTAssertTrue(empty.isEmpty)
  }

  func testRemovingOneAndClearing() {
    var q = queue("a", "b", "c")
    q.remove("b")
    q.remove("zzz")
    XCTAssertEqual(ids(q), ["a", "c"])
    q.clear()
    XCTAssertTrue(q.isEmpty)
  }

  // MARK: A place that changes

  /// "Mark as Unplayed" puts an episode's place back to 0:00. If it is queued, it starts from
  /// there when Up Next reaches it, and the queue keeps its order.
  func testSettingAQueuedPlaceKeepsTheOrderAndStartsFromTheNewPlace() {
    var q = UpNextQueue(items: [item("a"), item("b", position: 1800), item("c", position: 90)])
    XCTAssertTrue(q.setPosition(0, for: "b"))
    XCTAssertEqual(ids(q), ["a", "b", "c"])
    XCTAssertEqual(q.items.map(\.position), [0, 0, 90])
    XCTAssertEqual(q.takeNext()?.id, "a")
    XCTAssertEqual(q.takeNext()?.position, 0)
  }

  func testSettingThePlaceOfAnEpisodeThatIsNotQueuedChangesNothing() {
    var q = UpNextQueue(items: [item("a", position: 30)])
    XCTAssertFalse(q.setPosition(0, for: "zzz"))
    XCTAssertEqual(q.items.map(\.position), [30])
  }

  func testSettingThePlaceToWhatItAlreadyIsReportsNoChange() {
    var q = UpNextQueue(items: [item("a", position: 0)])
    XCTAssertFalse(q.setPosition(0, for: "a"))
  }

  // MARK: Playing

  func testAnEpisodeThatStartsPlayingLeavesTheQueue() {
    var q = queue("a", "b", "c")
    q.startedPlaying("b")
    XCTAssertEqual(ids(q), ["a", "c"])
  }

  func testWhenAnEpisodeEndsTheFirstQueuedOneComesOffTheQueue() {
    var q = queue("a", "b")
    XCTAssertEqual(q.takeNext()?.id, "a")
    XCTAssertEqual(ids(q), ["b"])
    XCTAssertEqual(q.takeNext()?.id, "b")
    XCTAssertNil(q.takeNext())
    XCTAssertTrue(q.isEmpty)
  }

  func testAnItemThatCannotBePlayedIsSkipped() {
    var q = queue("a", "bad", "c")
    let next = q.takeNext { $0.id != "a" && $0.id != "bad" }
    XCTAssertEqual(next?.id, "c")
    XCTAssertTrue(q.isEmpty)
  }

  // MARK: Without a connection

  func testOfflineTheFirstEpisodeOnThePhoneStartsAndTheOthersStayInOrder() {
    var q = queue("a", "b", "c", "d")
    let take = q.take(offline: true, hasFile: { $0.id == "c" || $0.id == "d" })
    XCTAssertEqual(take.item?.id, "c")
    XCTAssertEqual(take.passedOver, 2)
    XCTAssertEqual(ids(q), ["a", "b", "d"])
  }

  func testOfflineWithTheFirstOneOnThePhoneNothingIsPassedOver() {
    var q = queue("a", "b")
    let take = q.take(offline: true, hasFile: { _ in true })
    XCTAssertEqual(take.item?.id, "a")
    XCTAssertEqual(take.passedOver, 0)
    XCTAssertEqual(ids(q), ["b"])
  }

  func testOfflineWithNothingOnThePhoneStartsNothingAndKeepsTheQueue() {
    var q = queue("a", "bad", "c")
    let take = q.take(offline: true, hasFile: { _ in false }, canPlay: { $0.id == "c" })
    XCTAssertNil(take.item)
    XCTAssertEqual(take.passedOver, 0)
    XCTAssertEqual(ids(q), ["a", "bad", "c"])
  }

  func testOfflineWithAnEmptyQueueStartsNothing() {
    var q = queue()
    let take = q.take(offline: true, hasFile: { _ in true })
    XCTAssertNil(take.item)
    XCTAssertEqual(take.passedOver, 0)
    XCTAssertTrue(q.isEmpty)
  }

  func testOnlineItWorksAsTakeNextAndDropsWhatCannotBePlayed() {
    var q = queue("a", "bad", "c", "d")
    let take = q.take(
      offline: false, hasFile: { $0.id == "d" }, canPlay: { $0.id != "a" && $0.id != "bad" })
    XCTAssertEqual(take.item?.id, "c")
    XCTAssertEqual(take.passedOver, 0)
    XCTAssertEqual(ids(q), ["d"])
  }

  func testPlayingFromAListPutsTheEpisodeThatWasPlayingBackAtTheTopWithItsPlace() {
    var q = queue("a", "b")
    q.startedFromList("x", previous: item("p", position: 321), previousFinished: false)
    XCTAssertEqual(ids(q), ["p", "a", "b"])
    XCTAssertEqual(q.items.first?.position, 321)
  }

  func testAFinishedEpisodeIsNotPutBack() {
    var q = queue("a")
    q.startedFromList("x", previous: item("p", position: 600), previousFinished: true)
    XCTAssertEqual(ids(q), ["a"])
  }

  func testNothingWasPlayingSoNothingIsPutBack() {
    var q = queue("a", "x")
    q.startedFromList("x", previous: nil, previousFinished: false)
    XCTAssertEqual(ids(q), ["a"])
  }

  func testPickingTheQueuedEpisodeThatIsAlreadyPlayingDoesNotQueueItAgain() {
    var q = queue("a")
    q.startedFromList("p", previous: item("p", position: 5), previousFinished: false)
    XCTAssertEqual(ids(q), ["a"])
  }

  func testPickingAQueuedEpisodeRemovesItAndQueuesTheOneThatWasPlaying() {
    var q = queue("a", "b", "c")
    q.startedFromList("b", previous: item("p"), previousFinished: false)
    XCTAssertEqual(ids(q), ["p", "a", "c"])
  }

  // MARK: Where an item plays from

  func testAQueuedItemPlaysFromItsDownloadWhenItHasOne() {
    let file = URL(fileURLWithPath: "/tmp/a.mp3")
    XCTAssertEqual(QueueSource.url(for: item("a"), localFile: file), file)
  }

  func testAnItemWhoseDownloadWasDeletedStreamsFromItsAddress() {
    XCTAssertEqual(
      QueueSource.url(for: item("a"), localFile: nil)?.absoluteString,
      "https://cdn.example.com/a.mp3")
  }

  func testAnItemWithNoFileAndNoUsableAddressHasNoSource() {
    for bad in ["", "not a link", "ftp://example.com/a.mp3", "https://"] {
      var broken = item("a")
      broken.url = bad
      XCTAssertNil(QueueSource.url(for: broken, localFile: nil), bad)
    }
  }

  // MARK: Saving

  func testTheQueueSurvivesARestart() throws {
    let file = FileManager.default.temporaryDirectory.appendingPathComponent(
      "up-next-\(UUID().uuidString)/up-next.json")
    defer { try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
    var q = queue("a", "b")
    q.add(item("c", position: 42.5), at: .next)
    try q.save(to: file)
    XCTAssertEqual(UpNextQueue.load(from: file), q)
  }

  func testAMissingOrBrokenFileIsAnEmptyQueue() throws {
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: folder) }
    XCTAssertTrue(UpNextQueue.load(from: folder.appendingPathComponent("none.json")).isEmpty)
    let broken = folder.appendingPathComponent("broken.json")
    try Data("{nope".utf8).write(to: broken)
    XCTAssertTrue(UpNextQueue.load(from: broken).isEmpty)
  }
}

final class QueueItemChaptersTests: XCTestCase {
  func testChaptersAddressSurvivesSavingAndOldFilesStillRead() throws {
    let item = QueueItem(id: "a", url: "https://x/a.mp3", title: "A", chaptersUrl: "https://x/c.json")
    let data = try JSONEncoder().encode(UpNextQueue(items: [item]))
    XCTAssertEqual(try JSONDecoder().decode(UpNextQueue.self, from: data).items.first?.chaptersUrl, "https://x/c.json")
    let old = Data(
      #"{"items":[{"id":"a","url":"u","type":"","title":"A","showTitle":"","position":0}]}"#.utf8)
    XCTAssertNil(try JSONDecoder().decode(UpNextQueue.self, from: old).items.first?.chaptersUrl)
  }
}

final class QueueItemLanguageTests: XCTestCase {
  func testTheShowsLanguageSurvivesSavingAndOldFilesStillRead() throws {
    let item = QueueItem(id: "a", url: "https://x/a.mp3", title: "A", language: "de")
    let data = try JSONEncoder().encode(UpNextQueue(items: [item]))
    XCTAssertEqual(try JSONDecoder().decode(UpNextQueue.self, from: data).items.first?.language, "de")
    let old = Data(
      #"{"items":[{"id":"a","url":"u","type":"","title":"A","showTitle":"","position":0}]}"#.utf8)
    XCTAssertNil(try JSONDecoder().decode(UpNextQueue.self, from: old).items.first?.language)
  }
}

final class QueueItemNotesTests: XCTestCase {
  func testNotesAndShowLinkSurviveSavingAndOldFilesStillRead() throws {
    let item = QueueItem(
      id: "a", url: "https://x/a.mp3", title: "A", notes: "Sponsored by Acme",
      showLink: "https://x.example")
    let data = try JSONEncoder().encode(UpNextQueue(items: [item]))
    let back = try JSONDecoder().decode(UpNextQueue.self, from: data).items.first
    XCTAssertEqual(back?.notes, "Sponsored by Acme")
    XCTAssertEqual(back?.showLink, "https://x.example")
    let old = Data(
      #"{"items":[{"id":"a","url":"u","type":"","title":"A","showTitle":"","position":0}]}"#.utf8)
    let older = try JSONDecoder().decode(UpNextQueue.self, from: old).items.first
    XCTAssertNil(older?.notes)
    XCTAssertNil(older?.showLink)
  }
}
