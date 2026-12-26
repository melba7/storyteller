import Foundation
import XCTest
@testable import LofiAtmosphere
import LofiText

/// Prompt version 7 (Opus 5.6's plan, 2026-12-26): older places, the drone, the move's words.
final class PromptSevenTests: XCTestCase {
    /// 20 places, one per sentence; the passage names the first one, long off the list.
    func testOlderPlacesNamedInThePassageAreListedAndTheRestByName() throws {
        let names = ["the lighthouse keeper's cottage"] + (1..<20).map { "the room number \($0)" }
        let sentences = names.indices.map { "Sentence \($0)." } + ["They walked back to the lighthouse at dusk."]
        let guardian = try SpoilerGuard(chapters: [sentences])
        var memory = PlaceMemory()
        for (index, name) in names.enumerated() {
            let position = try XCTUnwrap(try guardian.position(chapterOrdinal: 0, sentenceIndex: index))
            memory.record(.init(
                position: position, sentence: sentences[index],
                scene: StoryScene(placeID: "p\(index + 1)", placeName: name, setting: .indoors, layers: [SceneLayer(.roomTone)])
            ))
        }
        let last = try XCTUnwrap(try guardian.position(chapterOrdinal: 0, sentenceIndex: names.count))
        let message = ClaudeScenePrompt.message(for: try guardian.window(at: last), memory: memory)
        XCTAssertTrue(message.contains("Older places whose names come up in the passage:\n- p1 \"the lighthouse keeper's cottage\""))
        XCTAssertTrue(message.contains("Other places visited, by name: "))
        XCTAssertTrue(message.contains("p2 \"the room number 1\""))
        XCTAssertFalse(message.contains("- p20 \"the room number 19\" (indoors): roomTone soft\n- p1 "), "p1 is not among the recent")
    }

    func testAPlaceIsNeverRememberedWithTheDrone() throws {
        let guardian = try SpoilerGuard(chapters: [["One."]])
        let position = try XCTUnwrap(try guardian.position(chapterOrdinal: 0, sentenceIndex: 0))
        let memory = PlaceMemory(entries: [.init(
            position: position, sentence: "One.",
            scene: StoryScene(placeID: "p1", setting: .indoors, layers: [SceneLayer(.deepDrone), SceneLayer(.roomTone)])
        )])
        XCTAssertEqual(memory.recent(limit: 1).first?.layers.map(\.sound), [.roomTone])
    }

    func testTheMovesWordsComeBackWithATransitionAndTheTimingIsKept() throws {
        let answer = #"{\"place\":\"new\",\"placeName\":\"the street\",\"setting\":\"outdoors\",\"state\":\"\",\"sounds\":[{\"sound\":\"oldTown\",\"level\":\"soft\"}],\"newSounds\":[],\"moment\":\"none\",\"transition\":\"stepOutside\",\"oneShot\":{\"sound\":\"none\",\"quote\":\"\"},\"world\":\"\",\"cue\":\"\",\"since\":\"\",\"move\":\"pushed the door open\",\"confidence\":0.9}"#
        let response = #"{"model":"claude-opus-5-6","content":[{"type":"text","text":"\#(answer)"}],"stop_reason":"end_turn","usage":{"input_tokens":1,"output_tokens":1}}"#
        let parsed = try ClaudeSceneEngine.parse(Data(response.utf8), memory: PlaceMemory())
        XCTAssertEqual(parsed.move, "pushed the door open")
        XCTAssertNotNil(ClaudeScenePrompt.schema["properties"].flatMap { ($0 as? [String: Any])?["move"] })

        let scene = StoryScene(placeID: "p1", layers: [SceneLayer(.oldTown)], transition: .stepOutside, transitionAt: 0.6)
        let decoded = try JSONDecoder().decode(StoryScene.self, from: JSONEncoder().encode(scene))
        XCTAssertEqual(decoded.transitionAt, 0.6)
        XCTAssertEqual(StoryScene(placeID: nil, layers: [], transitionAt: 4).transitionAt, 1, "kept inside the sentence")
    }
}
