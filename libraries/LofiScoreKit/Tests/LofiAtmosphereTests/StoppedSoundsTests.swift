import Foundation
import XCTest
@testable import LofiAtmosphere
import LofiAudioCore

/// The listener stops one sound of the scene (the rain, the crowd) from the sounds sheet.
final class StoppedSoundsTests: XCTestCase {
    func testAStoppedSoundFadesOutStaysOutAndComesBack() throws {
        let h = PlayerTests.Harness(track: try PlayerTests.track())
        h.narrate(10, then: 25)
        let rain = try XCTUnwrap(h.audible.first { $0.hasPrefix("rain-") })
        XCTAssertEqual(h.audible, ["town.wav", rain])

        h.player.setStoppedSounds([.rain])
        h.scheduler.advance(by: 5)
        XCTAssertEqual(h.audible, ["town.wav"], "only the rain stops")
        XCTAssertEqual(h.snapshot.stoppedSounds, [.rain])

        // Out on the moor there is rain again, and it stays stopped.
        h.narrate(40, then: 25)
        XCTAssertEqual(h.audible, ["wind.wav"])

        h.player.setStoppedSounds([])
        h.scheduler.advance(by: 5)
        XCTAssertEqual(h.audible.count, 2)
        XCTAssertTrue(h.audible.contains("wind.wav"))
        XCTAssertTrue(h.audible.contains { $0.hasPrefix("rain-") })
    }

    func testAStoppedSoundLeavesRoomForTheNextOneAtALowIntensity() throws {
        var config = PlayerTests.Harness.steadyConfig
        config.intensity = 0
        let h = PlayerTests.Harness(track: try PlayerTests.track(), config: config)
        h.narrate(10, then: 25)
        XCTAssertEqual(h.audible, ["town.wav"], "the street's first sound, as the scorer gave it")
        h.player.setStoppedSounds([.oldTown])
        h.scheduler.advance(by: 5)
        XCTAssertEqual(h.audible.count, 1)
        XCTAssertTrue(h.audible.contains { $0.hasPrefix("rain-") })
    }
}
