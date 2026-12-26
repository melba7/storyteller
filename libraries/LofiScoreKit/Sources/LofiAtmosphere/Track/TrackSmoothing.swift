import Foundation

extension AtmosphereTrack {
    /// The track as it is played: the same scenes, with the small changes inside a place
    /// that a listener hears as flicker taken out. Works on tracks already scored.
    ///
    /// - A faint sound of the place joins only when two entries in a row have it, and
    ///   leaves only when two in a row lack it.
    /// - A sound keeps the kind (variant) it started with in that place, also when the
    ///   story comes back to the place later.
    /// - A deep drone is dropped where the place has a sound of its own.
    ///
    /// A visit ends at a change of place, a swell or hush, or a transition: those are the
    /// story's own changes and play as scored.
    ///
    /// Spoiler safety: each entry is changed only from itself and the entries before it.
    public func smoothedForPlayback() -> AtmosphereTrack {
        var out: [Entry] = []
        var previousRaw: Entry?
        var shown: StoryScene?
        var visitVariants: [AmbientSound: String?] = [:]
        var placeVariants: [String: [AmbientSound: String?]] = [:]
        for entry in entries {
            let raw = Self.withoutDrone(entry.scene)
            let scene: StoryScene
            if let before = previousRaw, let playing = shown, Self.continuesVisit(raw, after: before.scene) {
                scene = Self.steadied(raw, before: Self.withoutDrone(before.scene), playing: playing, variants: visitVariants)
            } else {
                visitVariants = raw.placeID.flatMap { placeVariants[$0] } ?? [:]
                scene = raw.with(layers: Self.keepingKinds(raw.layers, variants: visitVariants))
            }
            for layer in scene.layers where visitVariants[layer.sound] == nil {
                visitVariants[layer.sound] = .some(layer.variant)
            }
            if let id = scene.placeID { placeVariants[id] = visitVariants }
            out.append(scene == entry.scene ? entry : Entry(copying: entry, scene: scene))
            previousRaw = entry
            shown = scene
        }
        return AtmosphereTrack(
            engineID: engineID, bookID: bookID, wordsBetweenEntries: wordsBetweenEntries,
            chapterStarts: chapterStarts, entries: out, variants: variants, cues: cues
        )
    }

    /// The same place, and not a moment of the story's own.
    static func continuesVisit(_ scene: StoryScene, after previous: StoryScene) -> Bool {
        guard let id = scene.placeID, id == previous.placeID else { return false }
        return scene.moment == nil && scene.transition == nil
    }

    /// The deep drone has no source of its own: it stays only where nothing else of the
    /// place plays.
    static func withoutDrone(_ scene: StoryScene) -> StoryScene {
        guard scene.sounds.contains(.deepDrone),
              scene.layers.contains(where: { $0.sound != .deepDrone && $0.sound.scope == .place })
        else { return scene }
        return scene.with(layers: scene.layers.filter { $0.sound != .deepDrone })
    }

    private static func steadied(
        _ raw: StoryScene, before: StoryScene, playing: StoryScene, variants: [AmbientSound: String?]
    ) -> StoryScene {
        func flickers(_ layer: SceneLayer) -> Bool { layer.level == .faint && layer.sound.scope == .place }
        var layers: [SceneLayer] = []
        for layer in raw.layers {
            // A faint sound new to the place waits for a second entry that has it.
            if flickers(layer), playing.level(of: layer.sound) == nil, before.level(of: layer.sound) == nil { continue }
            layers.append(layer)
        }
        // A faint sound that was playing stays for one entry without it.
        for layer in playing.layers where flickers(layer) && raw.level(of: layer.sound) == nil {
            if before.level(of: layer.sound) != nil { layers.append(layer) }
        }
        return raw.with(layers: keepingKinds(layers, variants: variants))
    }

    private static func keepingKinds(_ layers: [SceneLayer], variants: [AmbientSound: String?]) -> [SceneLayer] {
        layers.map { layer in
            guard let kept = variants[layer.sound], kept != layer.variant else { return layer }
            return SceneLayer(layer.sound, layer.level, variant: kept)
        }
    }
}

extension StoryScene {
    /// The same scene with other sounds.
    func with(layers: [SceneLayer]) -> StoryScene {
        StoryScene(
            placeID: placeID, placeName: placeName, setting: setting, layers: layers, confidence: confidence,
            cue: cue, moment: moment, state: state, transition: transition, transitionAt: transitionAt
        )
    }
}
