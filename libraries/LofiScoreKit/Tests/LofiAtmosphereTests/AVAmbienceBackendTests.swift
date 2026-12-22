#if canImport(AVFoundation)
import AVFoundation
import LofiAudioCore
import XCTest
@testable import LofiAtmosphere

/// The real engine, rendering into a buffer, so no audio device is needed.
final class AVAmbienceBackendTests: XCTestCase {
    private static let rate = 44_100.0

    /// Two seconds of a steady tone, high enough for the muffle to take it away.
    private func tone() throws -> URL {
        var buffer = StereoBuffer(frames: Int(2 * Self.rate), sampleRate: Self.rate)
        for frame in 0..<buffer.frames {
            let value = Float(0.5 * sin(2 * Double.pi * 6000 * Double(frame) / Self.rate))
            buffer.left[frame] = value
            buffer.right[frame] = value
        }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("tone-\(UUID().uuidString).wav")
        try WAVFile.write(buffer, to: url)
        addTeardownBlock { try? FileManager.default.removeItem(at: url) }
        return url
    }

    private func makeBackend() throws -> AVAmbienceBackend {
        AVAmbienceBackend(offlineFormat: try XCTUnwrap(AVAudioFormat(standardFormatWithSampleRate: Self.rate, channels: 2)))
    }

    /// The loudest sample of the fifth block, when the filters have settled.
    private func loudness(of backend: AVAmbienceBackend) throws -> Float {
        let format = try XCTUnwrap(AVAudioFormat(standardFormatWithSampleRate: Self.rate, channels: 2))
        let buffer = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 4096))
        for _ in 0..<5 { try backend.renderOffline(4096, into: buffer) }
        let samples = try XCTUnwrap(buffer.floatChannelData)[0]
        return (0..<Int(buffer.frameLength)).map { abs(samples[$0]) }.max() ?? 0
    }

    /// Making the engine sets up an audio device. A book or its settings that only open must
    /// not do that.
    func testOpeningABookMakesNoEngine() throws {
        XCTAssertFalse(AVAmbienceBackend().hasEngine)
        let backend = try makeBackend()
        XCTAssertEqual(try backend.load(tone(), slot: 0, filter: .standard), 2, accuracy: 0.01)
        backend.setGain(0, slot: 0)
        backend.setMuffle(1, slot: 0)
        backend.stop(slot: 0)
        backend.stopOnce(fade: 0)
        backend.stopEngine()
        XCTAssertFalse(backend.isEngineRunning)
        XCTAssertFalse(backend.hasEngine)
        XCTAssertThrowsError(try backend.play(slot: 0, from: 0))
        try backend.startEngine()
        XCTAssertTrue(backend.hasEngine)
        XCTAssertTrue(backend.isEngineRunning)
    }

    func testWhatWasSetBeforeTheStartIsHeard() throws {
        var heard: [Float] = []
        for muffle: Float in [0, 1] {
            let backend = try makeBackend()
            _ = try backend.load(tone(), slot: 3, filter: .standard)
            backend.setMuffle(muffle, slot: 3)
            try backend.startEngine()
            try backend.play(slot: 3, from: 0)
            backend.setGain(1, slot: 3)
            heard.append(try loudness(of: backend))
        }
        XCTAssertGreaterThan(heard[0], 0.1)
        XCTAssertLessThan(heard[1], heard[0] / 10)
    }

    /// After a reset of the phone's media services, the player loads every sound again.
    func testARebuildStartsAfresh() throws {
        let backend = try makeBackend()
        _ = try backend.load(tone(), slot: 0, filter: .standard)
        try backend.startEngine()
        backend.rebuild()
        XCTAssertFalse(backend.hasEngine)
        _ = try backend.load(tone(), slot: 0, filter: .standard)
        try backend.startEngine()
        try backend.play(slot: 0, from: 0.5)
        backend.setGain(1, slot: 0)
        XCTAssertGreaterThan(try loudness(of: backend), 0.1)
    }
}
#endif
