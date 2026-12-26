import Foundation
import XCTest
@testable import LofiAtmosphere

/// The small changes inside a place that a listener hears as flicker (Opus 5.6's plan, 2026-12-26).
final class TrackSmoothingTests: XCTestCase {
    private func scenes(_ track: AtmosphereTrack) -> [[String]] {
        track.smoothedForPlayback().entries.map { $0.scene.layers.map(\.key) }
    }

    func testAFaintSoundJoinsAndLeavesOnlyWhenTwoEntriesAgree() throws {
        let fire = SceneLayer(.fireplace, .soft)
        let clock = SceneLayer(.clock, .faint)
        let track = try testTrack([
            (0, "inn", [fire], 0.9),
            (10, "inn", [fire, clock], 0.9), // once: not yet
            (20, "inn", [fire], 0.9),
            (30, "inn", [fire, clock], 0.9),
            (40, "inn", [fire, clock], 0.9), // twice: it joins
            (50, "inn", [fire], 0.9), // once without: it stays
            (60, "inn", [fire], 0.9), // twice without: it leaves
        ])
        XCTAssertEqual(scenes(track), [
            ["fireplace"], ["fireplace"], ["fireplace"], ["fireplace"],
            ["fireplace", "clock"], ["fireplace", "clock"], ["fireplace"],
        ])
    }

    func testAChangeOfPlaceOrAStrongerSoundPlaysAtOnce() throws {
        let track = try testTrack([
            (0, "inn", [SceneLayer(.fireplace, .soft)], 0.9),
            (10, "inn", [SceneLayer(.fireplace, .soft), SceneLayer(.crowd, .soft)], 0.9),
            (20, "street", [SceneLayer(.oldTown, .soft), SceneLayer(.rain, .faint)], 0.9),
        ])
        XCTAssertEqual(scenes(track), [["fireplace"], ["fireplace", "crowd"], ["oldTown", "rain"]])
    }

    func testASoundKeepsItsKindInThePlaceAlsoOnTheWayBack() throws {
        let track = try testTrack([
            (0, "hall", [SceneLayer(.clock, .soft, variant: "grandfatherClock")], 0.9),
            (10, "hall", [SceneLayer(.clock, .soft, variant: "mantelClock")], 0.9),
            (20, "study", [SceneLayer(.clock, .soft, variant: "mantelClock")], 0.9),
            (30, "hall", [SceneLayer(.clock, .soft, variant: "mantelClock")], 0.9),
        ])
        XCTAssertEqual(scenes(track), [
            ["clock.grandfatherClock"], ["clock.grandfatherClock"], ["clock.mantelClock"], ["clock.grandfatherClock"],
        ])
    }

    func testTheDroneStaysOnlyWhereThePlaceHasNoSoundOfItsOwn() throws {
        let track = try testTrack([
            (0, "cabin", [SceneLayer(.openSea, .soft), SceneLayer(.deepDrone, .faint, variant: "eerieStillness")], 0.9),
            (10, "void", [SceneLayer(.deepDrone, .soft, variant: "deepSpace")], 0.9),
            (20, "deck", [SceneLayer(.deepDrone, .faint), SceneLayer(.footsteps, .faint)], 0.9),
        ])
        XCTAssertEqual(scenes(track), [["openSea"], ["deepDrone.deepSpace"], ["deepDrone", "footsteps"]])
    }

    func testIndoorsTheRoomLeadsAndOtherwiseTheScorersOrderStands() {
        let indoors = StoryScene(placeID: "cabin", setting: .indoors, layers: [SceneLayer(.seaShore), SceneLayer(.fireplace)], confidence: 1)
        XCTAssertEqual(indoors.layers.map(\.sound), [.fireplace, .seaShore])
        let outdoors = StoryScene(placeID: "street", setting: .outdoors, layers: [SceneLayer(.oldTown), SceneLayer(.rain)], confidence: 1)
        XCTAssertEqual(outdoors.layers.map(\.sound), [.oldTown, .rain])
        let louder = StoryScene(placeID: "cabin", setting: .indoors, layers: [SceneLayer(.seaShore, .full), SceneLayer(.fireplace)], confidence: 1)
        XCTAssertEqual(louder.layers.first?.sound, .seaShore, "a louder sound still leads")
        let reordered = StoryScene(placeID: "street", setting: .outdoors, layers: [SceneLayer(.rain), SceneLayer(.oldTown)], confidence: 1)
        XCTAssertTrue(reordered.soundsLike(outdoors), "order alone is not a change")
    }

    func testASmallChangeDoesNotHoldBackTheNextRealOne() throws {
        let track = try testTrack([
            (0, "inn", [SceneLayer(.fireplace, .soft)], 0.9),
            (10, "inn", [SceneLayer(.fireplace, .full)], 0.9),
            (20, "street", [SceneLayer(.oldTown, .soft)], 0.9),
        ])
        var director = AtmosphereDirector()
        director.setTrack(track)
        _ = director.step(at: 0, now: 0, seek: true)
        guard case .change = director.step(at: 10, now: 25) else { return XCTFail("the fire grows") }
        guard case .change = director.step(at: 20, now: 30) else {
            return XCTFail("the street should not wait for a dwell started by the fire")
        }
    }
}
