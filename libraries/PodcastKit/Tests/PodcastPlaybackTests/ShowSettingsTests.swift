import XCTest

@testable import PodcastPlayback

final class ShowSettingsTests: XCTestCase {
  // MARK: The start

  func testAFreshEpisodeStartsAfterTheIntro() {
    XCTAssertEqual(ShowRules.start(savedPosition: 0, duration: 1800, played: false, intro: 30), 30)
  }

  func testAPlayedEpisodeStartsAfterTheIntroToo() {
    XCTAssertEqual(ShowRules.start(savedPosition: 900, duration: 1800, played: true, intro: 30), 30)
  }

  func testResumingPastTheIntroIsLeftAlone() {
    XCTAssertEqual(ShowRules.start(savedPosition: 600, duration: 1800, played: false, intro: 30), 600)
    XCTAssertEqual(ShowRules.start(savedPosition: 30, duration: 1800, played: false, intro: 30), 30)
  }

  func testResumingInsideTheIntroMovesToItsEnd() {
    XCTAssertEqual(ShowRules.start(savedPosition: 12, duration: 1800, played: false, intro: 30), 30)
  }

  func testNoIntroIsTheResumeRule() {
    XCTAssertEqual(ShowRules.start(savedPosition: 0, duration: 1800, played: false, intro: 0), 0)
    XCTAssertEqual(ShowRules.start(savedPosition: 500, duration: 1800, played: false, intro: 0), 500)
  }

  func testAnIntroLongerThanTheEpisodeDoesNothing() {
    XCTAssertEqual(ShowRules.start(savedPosition: 0, duration: 20, played: false, intro: 30), 0)
    XCTAssertEqual(ShowRules.start(savedPosition: 0, duration: 35, played: false, intro: 30), 0)
  }

  func testTheIntroIsKeptWithinOneTwentySeconds() {
    XCTAssertEqual(ShowRules.start(savedPosition: 0, duration: 3000, played: false, intro: 500), 120)
    XCTAssertEqual(ShowRules.clampedSkip(-4), 0)
    XCTAssertEqual(ShowRules.clampedSkip(.nan), 0)
  }

  func testAnUnknownLengthStillSkipsTheIntro() {
    XCTAssertEqual(ShowRules.start(savedPosition: 0, duration: nil, played: false, intro: 15), 15)
  }

  // MARK: The end

  func testTheOutroBeginsThatFarFromTheEnd() {
    XCTAssertEqual(ShowRules.outroStart(duration: 1800, outro: 45), 1755)
  }

  func testNoOutroOrNoLengthMeansNoEarlyEnd() {
    XCTAssertNil(ShowRules.outroStart(duration: 1800, outro: 0))
    XCTAssertNil(ShowRules.outroStart(duration: nil, outro: 30))
    XCTAssertNil(ShowRules.outroStart(duration: 0, outro: 30))
  }

  func testTheOutroIsClampedToTheEpisode() {
    // An outro longer than the episode cannot end it before the intro is over.
    XCTAssertEqual(ShowRules.outroStart(duration: 100, outro: 120, intro: 60), 65)
    XCTAssertEqual(ShowRules.outroStart(duration: 100, outro: 120), 5)
    XCTAssertNil(ShowRules.outroStart(duration: 40, outro: 30, intro: 120), "the end would be after the episode")
  }

  func testTheEpisodeEndsAtTheOutro() {
    XCTAssertFalse(ShowRules.shouldEnd(position: 1754.9, outroStart: 1755))
    XCTAssertTrue(ShowRules.shouldEnd(position: 1755, outroStart: 1755))
    XCTAssertFalse(ShowRules.shouldEnd(position: 99999, outroStart: nil))
  }

  func testAPlaceChosenInTheOutroIsHeard() {
    // A scrub to 25 seconds before the end of a show that skips its last 45 seconds.
    XCTAssertFalse(ShowRules.shouldEnd(position: 1775, outroStart: 1755, chosen: 1775))
    XCTAssertFalse(ShowRules.shouldEnd(position: 1799, outroStart: 1755, chosen: 1755))
    // A place before the outro is played into it, which ends the episode as before.
    XCTAssertTrue(ShowRules.shouldEnd(position: 1755, outroStart: 1755, chosen: 1754))
    XCTAssertTrue(ShowRules.shouldEnd(position: 1755, outroStart: 1755, chosen: nil))
    // No usable place.
    XCTAssertTrue(ShowRules.shouldEnd(position: 1755, outroStart: 1755, chosen: .nan))
  }

  func testAPlaceInTheOutroCanBeChosenBeforeTheLengthIsKnown() {
    // A line of the transcript of an episode that is not loaded yet, tapped in a search.
    let chosen = 1775.0
    XCTAssertFalse(ShowRules.shouldEnd(position: chosen, outroStart: nil, chosen: chosen))
    let outroStart = ShowRules.outroStart(duration: 1800, outro: 45)
    XCTAssertFalse(ShowRules.shouldEnd(position: chosen + 1, outroStart: outroStart, chosen: chosen))
  }

  func testPlayAfterTheOutroEndedTheEpisodeStartsOver() {
    // Ended at the outro: Play starts the episode again instead of playing the credits.
    XCTAssertTrue(
      ShowRules.startsOverAfterOutro(
        position: 1755.2, place: 1755.2, outroStart: 1755, ended: true))
    // A scrub back into the episode after that end is a place to play from, also while the
    // seek is still on its way (the clock is still at the outro).
    XCTAssertFalse(
      ShowRules.startsOverAfterOutro(position: 900, place: 900, outroStart: 1755, ended: true))
    XCTAssertFalse(
      ShowRules.startsOverAfterOutro(position: 1755.2, place: 900, outroStart: 1755, ended: true))
    // A scrub further into the outro, to hear the credits, plays them.
    XCTAssertFalse(
      ShowRules.startsOverAfterOutro(position: 1790, place: 1790, outroStart: 1755, ended: true))
    // Not ended by the outro (it is not set, or not reached yet).
    XCTAssertFalse(
      ShowRules.startsOverAfterOutro(
        position: 1755.2, place: 1755.2, outroStart: 1755, ended: false))
    XCTAssertFalse(
      ShowRules.startsOverAfterOutro(position: 1755.2, place: 1755.2, outroStart: nil, ended: true))
  }

  func testAScrubBackBeforeTheOutroSwitchesTheOutroSkipOnAgain() {
    // The outro ended the episode and the listener moved back into it: the outro counts again.
    XCTAssertTrue(ShowRules.outroCountsAgain(place: 900, outroStart: 1755))
    XCTAssertTrue(ShowRules.outroCountsAgain(place: 0, outroStart: 1755))
    XCTAssertTrue(ShowRules.outroCountsAgain(place: 1754, outroStart: 1755))
    // At the outro's start (Play starts over there) and inside the outro (to hear the credits)
    // it stays off.
    XCTAssertFalse(ShowRules.outroCountsAgain(place: 1755, outroStart: 1755))
    XCTAssertFalse(ShowRules.outroCountsAgain(place: 1790, outroStart: 1755))
    // No outro known, or no usable place.
    XCTAssertFalse(ShowRules.outroCountsAgain(place: 900, outroStart: nil))
    XCTAssertFalse(ShowRules.outroCountsAgain(place: .nan, outroStart: 1755))
  }

  // MARK: The speed

  func testTheShowsOwnSpeedBeatsThePlayers() {
    XCTAssertEqual(ShowRules.speed(show: 1.5, player: Speed.clamped(1.0)).value, 1.5)
    XCTAssertEqual(ShowRules.speed(show: 9, player: Speed.clamped(1.0)).value, 3.0)
  }

  func testWithoutAShowSpeedThePlayersIsUsed() {
    XCTAssertEqual(ShowRules.speed(show: nil, player: Speed.clamped(1.7)).value, 1.7)
    XCTAssertEqual(ShowRules.speed(show: .nan, player: Speed.clamped(1.7)).value, 1.7)
  }

  // MARK: The file

  func testTheFileRoundTripsAndKeepsEveryShow() throws {
    let file = FileManager.default.temporaryDirectory.appendingPathComponent("show-settings-\(UUID().uuidString).json")
    defer { try? FileManager.default.removeItem(at: file) }
    let settings = [
      "a": ShowPlaybackSettings(introSeconds: 30, outroSeconds: 15, speed: 1.3, skipAds: true, skipPlugs: false),
      "b": ShowPlaybackSettings(),
    ]
    try ShowSettingsFile.save(settings, to: file)
    XCTAssertEqual(ShowSettingsFile.load(from: file), settings)
  }

  func testMissingKeysAreTheDefaultsAndABrokenFileIsEmpty() throws {
    let partial = try XCTUnwrap(ShowSettingsFile.decode(#"{"a":{"introSeconds":20},"b":{}}"#))
    XCTAssertEqual(partial["a"], ShowPlaybackSettings(introSeconds: 20))
    XCTAssertEqual(partial["b"], ShowPlaybackSettings())
    XCTAssertNil(partial["a"]?.skipAds, "null means follow the global switch")
    XCTAssertNil(ShowSettingsFile.decode("nope"))
    let missing = URL(fileURLWithPath: "/nowhere/show-settings.json")
    XCTAssertEqual(ShowSettingsFile.load(from: missing), [:])
  }

  // MARK: Up Next items

  func testAQueueFileFromBeforeShowIdsStillLoads() throws {
    let old = #"{"items":[{"id":"e1","url":"https://x.test/1.mp3","type":"audio/mpeg","title":"One","showTitle":"S","position":4}]}"#
    let queue = try JSONDecoder().decode(UpNextQueue.self, from: Data(old.utf8))
    XCTAssertEqual(queue.items.first?.id, "e1")
    XCTAssertNil(queue.items.first?.showId)
  }

  func testTheShowIdIsKeptInTheQueueFile() throws {
    let queue = UpNextQueue(items: [QueueItem(id: "e1", url: "https://x.test/1.mp3", title: "One", showId: "s1")])
    let data = try JSONEncoder().encode(queue)
    XCTAssertEqual(try JSONDecoder().decode(UpNextQueue.self, from: data).items.first?.showId, "s1")
  }

  func testAShowsSoundChoicesAreReadAndKept() throws {
    let read = try XCTUnwrap(
      ShowSettingsFile.decode(#"{"a":{"voiceBoost":"medium","trimSilence":"off"},"b":{"voiceBoost":"huge"},"c":{}}"#))
    XCTAssertEqual(read["a"]?.voiceBoost, .medium)
    // "off" is a choice of its own, not the same as following the listener.
    XCTAssertEqual(read["a"]?.trimSilence, TrimStrength.off)
    XCTAssertNil(read["b"]?.voiceBoost)
    XCTAssertNil(read["c"]?.trimSilence)
    let file = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).json")
    defer { try? FileManager.default.removeItem(at: file) }
    let saved = ["a": ShowPlaybackSettings(voiceBoost: .low, trimSilence: .strong)]
    try ShowSettingsFile.save(saved, to: file)
    XCTAssertEqual(ShowSettingsFile.load(from: file), saved)
  }
}
