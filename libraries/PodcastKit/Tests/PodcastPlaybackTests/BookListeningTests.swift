import Foundation
import Testing

@testable import PodcastPlayback

/// The time listened to books: how a stretch of playing is counted, and what is kept.
struct BookListeningTests {
  private var calendar: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return calendar
  }
  private let noon = Date(timeIntervalSince1970: 1_797_940_800)

  // MARK: The clock

  @Test func aStretchCountsFromPlayToPause() {
    var clock = BookListenClock()
    #expect(clock.mark(at: 100, playing: true, book: "lamp", rate: 1) == nil)
    let heard = clock.mark(at: 130, playing: false, book: "lamp", rate: 1)
    #expect(heard == BookListenClock.Heard(book: "lamp", listened: 30, bySpeed: 0))
    #expect(clock.mark(at: 200, playing: false, book: "lamp", rate: 1) == nil)
  }

  @Test func aLongStretchIsCountedPieceByPieceWithNothingTwice() {
    var clock = BookListenClock()
    _ = clock.mark(at: 0, playing: true, book: "lamp", rate: 1)
    let first = clock.mark(at: 15, playing: true, book: "lamp", rate: 1)
    let second = clock.mark(at: 32, playing: false, book: "lamp", rate: 1)
    #expect(first?.listened == 15)
    #expect(second?.listened == 17)
  }

  @Test func aFasterSpeedSavesTime() {
    var clock = BookListenClock()
    _ = clock.mark(at: 0, playing: true, book: "lamp", rate: 1.5)
    let heard = clock.mark(at: 20, playing: true, book: "lamp", rate: 1.5)
    #expect(heard?.listened == 20)
    #expect(heard?.bySpeed == 10)
  }

  @Test func thePieceBeforeAChangeOfSpeedKeepsItsOwnSpeed() {
    var clock = BookListenClock()
    _ = clock.mark(at: 0, playing: true, book: "lamp", rate: 1)
    let before = clock.mark(at: 10, playing: true, book: "lamp", rate: 2)
    let after = clock.mark(at: 20, playing: true, book: "lamp", rate: 2)
    #expect(before?.bySpeed == 0)
    #expect(after?.bySpeed == 10)
  }

  @Test func aSlowerSpeedSavesNothing() {
    var clock = BookListenClock()
    _ = clock.mark(at: 0, playing: true, book: "lamp", rate: 0.75)
    #expect(clock.mark(at: 20, playing: true, book: "lamp", rate: 0.75)?.bySpeed == 0)
  }

  @Test func theTimeBeforeAnotherBookBelongsToTheFirst() {
    var clock = BookListenClock()
    _ = clock.mark(at: 0, playing: true, book: "lamp", rate: 1)
    #expect(clock.mark(at: 12, playing: true, book: "salt", rate: 1)?.book == "lamp")
    #expect(clock.mark(at: 20, playing: false, book: nil, rate: 1)?.book == "salt")
  }

  @Test func aClockThatGoesBackOrIsNoNumberCountsNothing() {
    var clock = BookListenClock()
    _ = clock.mark(at: 50, playing: true, book: "lamp", rate: 1)
    #expect(clock.mark(at: 40, playing: true, book: "lamp", rate: 1) == nil)
    #expect(clock.mark(at: .nan, playing: true, book: "lamp", rate: 1) == nil)
    #expect(clock.mark(at: 60, playing: true, book: "lamp", rate: 1) == nil)
    #expect(clock.mark(at: 65, playing: true, book: "lamp", rate: .infinity)?.listened == 5)
    #expect(clock.mark(at: 70, playing: true, book: "lamp", rate: 1)?.bySpeed == 0)
  }

  @Test func aPauseThatWasNeverToldCountsHalfAMinuteAtMost() {
    var clock = BookListenClock()
    _ = clock.mark(at: 0, playing: true, book: "lamp", rate: 2)
    let heard = clock.mark(at: 7200, playing: true, book: "lamp", rate: 2)
    #expect(heard == BookListenClock.Heard(book: "lamp", listened: 30, bySpeed: 30))
    #expect(clock.mark(at: 7201, playing: true, book: "lamp", rate: 1)?.listened == 1)
  }

  @Test func playingWithNoBookCountsNothing() {
    var clock = BookListenClock()
    _ = clock.mark(at: 0, playing: true, book: nil, rate: 1)
    #expect(clock.mark(at: 10, playing: false, book: nil, rate: 1) == nil)
  }

  // MARK: What is kept

  @Test func timeIsKeptInAllByDayAndByBook() {
    var listening = BookListening()
    listening.add(.init(book: "lamp", listened: 60, bySpeed: 30), at: noon, calendar: calendar)
    listening.add(.init(book: "salt", listened: 40, bySpeed: 0), at: noon, calendar: calendar)
    listening.add(.init(book: "lamp", listened: 5, bySpeed: 0), at: noon, calendar: calendar)
    #expect(listening.stats.listened == 105)
    #expect(listening.stats.savedBySpeed == 30)
    #expect(listening.stats.days == ["2026-12-22": 105])
    #expect(listening.books == ["lamp": 65, "salt": 40])
  }

  @Test func itComesBackFromItsFileAsItWas() throws {
    var listening = BookListening()
    listening.add(.init(book: "lamp", listened: 60, bySpeed: 30), at: noon, calendar: calendar)
    let folder = FileManager.default.temporaryDirectory
      .appendingPathComponent("book-listening-\(UUID().uuidString)")
    defer { try? FileManager.default.removeItem(at: folder) }
    let file = folder.appendingPathComponent("book-stats.json")
    try BookListeningFile.save(listening, to: file)
    #expect(BookListeningFile.load(from: file) == listening)
  }

  @Test func aMissingOrBrokenFileIsNothingListened() throws {
    let file = FileManager.default.temporaryDirectory
      .appendingPathComponent("book-listening-\(UUID().uuidString).json")
    defer { try? FileManager.default.removeItem(at: file) }
    #expect(BookListeningFile.load(from: file) == BookListening())
    try Data("not json".utf8).write(to: file)
    #expect(BookListeningFile.load(from: file) == BookListening())
  }

  @Test func timesThatAreNoTimesAreLeftOut() throws {
    let saved = #"{"stats":{"listened":90,"days":{"2026-12-22":90,"soon":4}},"#
      + #""books":{"lamp":90,"salt":-3,"":7}}"#
    let listening = try JSONDecoder().decode(BookListening.self, from: Data(saved.utf8))
    #expect(listening.stats.listened == 90)
    #expect(listening.stats.days == ["2026-12-22": 90])
    #expect(listening.books == ["lamp": 90])
  }
}
