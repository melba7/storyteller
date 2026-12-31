#if canImport(AVFoundation)
import AVFoundation
import Foundation
import LofiAudioCore

/// The real atmosphere backend: its own `AVAudioEngine` with a few slots, each a player
/// node looping one recording gaplessly through an EQ that keeps it out of the voice's way.
///
/// It runs beside the music's engine, inside the narrator's audio session. What it never
/// does, by design (a test scans this file to keep it that way): change the audio session
/// (no category, mode, options or activation), touch Now Playing or the remote commands, or
/// touch the input node. It only reads the current route and listens for interruptions,
/// route changes and media services resets.
public final class AVAmbienceBackend: AmbienceBackend, @unchecked Sendable {
    public weak var delegate: AmbienceBackendDelegate?
    public let slotCount: Int
    /// Enough for a scene's ``StoryScene/maxLayers`` sounds and the old scene's fading out.
    public static let defaultSlotCount = 12
    /// Each slot's EQ: the presence dip, the high shelf, the speech-safe low-pass and the
    /// muffle (``setMuffle(_:slot:)``).
    static let bands = 4

    /// The engine and everything attached to it.
    private final class Graph: @unchecked Sendable {
        let engine = AVAudioEngine()
        let players: [AVAudioPlayerNode]
        let filters: [AVAudioUnitEQ]
        let mixer = AVAudioMixerNode()
        /// The shape each player is connected in.
        var formats: [AVAudioFormat?]
        /// The one-off sounds' voice, on the mixer's bus after the slots.
        let oncePlayer = AVAudioPlayerNode()
        let onceFilter = AVAudioUnitEQ(numberOfBands: AVAmbienceBackend.bands)
        var onceFormat: AVAudioFormat?

        init(slotCount: Int) {
            players = (0..<slotCount).map { _ in AVAudioPlayerNode() }
            filters = (0..<slotCount).map { _ in AVAudioUnitEQ(numberOfBands: AVAmbienceBackend.bands) }
            formats = Array(repeating: nil, count: slotCount)
        }
    }

    /// What a slot was given, for a graph that is made later.
    private struct Slot {
        var file: AVAudioFile?
        var filter: AmbienceFilter = .standard
        var muffle: Float = 0
    }

    private let notifications: NotificationCenter
    /// Made by the first ``startEngine()``, never earlier: it makes the system set up an audio
    /// device, which is slow, and once the whole app hung when Settings slid in meanwhile. A
    /// book or a page that only opens needs none.
    private var graph: Graph?
    private var slots: [Slot]
    /// Bumped by every one-off sound, so an earlier fade-out never stops a later sound.
    private var onceGeneration = 0
    /// Bumped whenever a slot is stopped or replaced, so its loop stops rescheduling.
    /// Guarded by `lock`, which is never held across AVFoundation calls.
    private var generations: [Int]
    private let lock = NSLock()
    private var engineObserver: NSObjectProtocol?
    private var sessionObservers: [NSObjectProtocol] = []
    private var outputChanged = false

    /// Set for offline rendering (tools that write a mix to a file).
    private let offline: (format: AVAudioFormat, maximumFrameCount: AVAudioFrameCount)?

    public init(slotCount: Int = AVAmbienceBackend.defaultSlotCount, notificationCenter: NotificationCenter = .default) {
        self.slotCount = slotCount
        notifications = notificationCenter
        offline = nil
        slots = Array(repeating: Slot(), count: slotCount)
        generations = Array(repeating: 0, count: slotCount)
        observeSession()
    }

    /// A backend that renders on request instead of to the output. Nothing is played and
    /// the audio session is not observed. Pull audio with ``renderOffline(_:into:)``.
    public init(offlineFormat format: AVAudioFormat, maximumFrameCount: AVAudioFrameCount = 4096, slotCount: Int = AVAmbienceBackend.defaultSlotCount) {
        self.slotCount = slotCount
        notifications = NotificationCenter()
        offline = (format, maximumFrameCount)
        slots = Array(repeating: Slot(), count: slotCount)
        generations = Array(repeating: 0, count: slotCount)
    }

    deinit {
        if let engineObserver { notifications.removeObserver(engineObserver) }
        for observer in sessionObservers { notifications.removeObserver(observer) }
        graph?.engine.stop()
    }

    @discardableResult
    public func renderOffline(_ frames: AVAudioFrameCount, into buffer: AVAudioPCMBuffer) throws -> Bool {
        guard offline != nil, let engine = graph?.engine, engine.isRunning else {
            buffer.frameLength = min(frames, buffer.frameCapacity)
            if let channels = buffer.floatChannelData {
                for channel in 0..<Int(buffer.format.channelCount) {
                    channels[channel].update(repeating: 0, count: Int(buffer.frameLength))
                }
            }
            return false
        }
        let status = try engine.renderOffline(frames, to: buffer)
        guard status == .success else {
            throw AmbienceError.loadFailed(file: "offline render", reason: "render status \(status.rawValue)")
        }
        return true
    }

    // MARK: - AmbienceBackend

    public var isEngineRunning: Bool { graph?.engine.isRunning ?? false }

    /// Whether the engine has been made, for the tests.
    var hasEngine: Bool { graph != nil }

    public var currentRoute: OutputRoute {
        #if os(iOS) || os(tvOS) || os(visionOS)
        return Self.route(of: AVAudioSession.sharedInstance().currentRoute)
        #else
        return .builtIn
        #endif
    }

    public func startEngine() throws {
        let graph = try self.graph ?? buildGraph()
        let engine = graph.engine
        guard !engine.isRunning else { return }
        let reconnect = withLock { () -> Bool in
            defer { outputChanged = false }
            return outputChanged
        }
        if reconnect { connectOutput(of: graph) }
        engine.prepare()
        try engine.start()
    }

    public func stopEngine() {
        for slot in 0..<slotCount { stop(slot: slot) }
        graph?.oncePlayer.stop()
        graph?.engine.stop()
    }

    public func rebuild() {
        for slot in 0..<slotCount { bump(slot) }
        graph?.engine.stop()
        if let engineObserver {
            notifications.removeObserver(engineObserver)
            self.engineObserver = nil
        }
        // The engine's last level changes may still wait on the main queue, and freeing the
        // engine before they are done crashes the app. So it lives a moment longer.
        if let old = graph { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { _ = old } }
        graph = nil
        slots = Array(repeating: Slot(), count: slotCount)
    }

    public func load(_ url: URL, slot: Int, filter: AmbienceFilter) throws -> TimeInterval {
        let file = try AVAudioFile(forReading: url)
        stop(slot: slot)
        slots[slot] = Slot(file: file, filter: filter)
        if let graph { fit(slot, into: graph) }
        let sampleRate = file.processingFormat.sampleRate
        guard sampleRate > 0 else { return 0 }
        return Double(file.length) / sampleRate
    }

    /// Connects the slot's player in the shape of its file, and sets its filter.
    private func fit(_ slot: Int, into graph: Graph) {
        guard let format = slots[slot].file?.processingFormat else { return }
        if let connected = graph.formats[slot],
           connected.sampleRate == format.sampleRate, connected.channelCount == format.channelCount {
            // Same shape as before: keep the connection.
        } else {
            graph.engine.disconnectNodeOutput(graph.players[slot])
            graph.engine.connect(graph.players[slot], to: graph.filters[slot], format: format)
            graph.formats[slot] = format
        }
        Self.configure(graph.filters[slot], for: slots[slot].filter)
        Self.muffle(graph.filters[slot], by: slots[slot].muffle)
    }

    public func play(slot: Int, from offset: TimeInterval) throws {
        guard let graph, graph.engine.isRunning else { throw AmbienceError.engineNotRunning }
        guard let file = slots[slot].file else { throw AmbienceError.loadFailed(file: "slot \(slot)", reason: "nothing loaded") }
        let player = graph.players[slot]
        let token = bump(slot)
        player.stop()
        let sampleRate = file.processingFormat.sampleRate
        var start = AVAudioFramePosition(max(0, offset) * sampleRate)
        if start >= file.length { start = 0 }
        let remaining = AVAudioFrameCount(clamping: file.length - start)
        if remaining > 0 {
            player.scheduleSegment(file, startingFrame: start, frameCount: remaining, at: nil)
        }
        // Queue the whole file behind it, and keep one more queued each time one is
        // used up: the player plays queued files back to back with no gap.
        scheduleLoop(slot, on: player, file: file, token: token)
        scheduleLoop(slot, on: player, file: file, token: token)
        try startNode(player, in: graph)
    }

    /// `play()` on an engine that is not running ends the app, and iOS stops the engine on a
    /// thread of its own when headphones come or go, so it is asked right before.
    private func startNode(_ player: AVAudioPlayerNode, in graph: Graph) throws {
        guard graph.engine.isRunning else { throw AmbienceError.engineNotRunning }
        player.play()
    }

    public func stop(slot: Int) {
        bump(slot)
        graph?.players[slot].stop()
    }

    public func setMuffle(_ amount: Float, slot: Int) {
        guard slots.indices.contains(slot) else { return }
        slots[slot].muffle = amount
        if let graph { Self.muffle(graph.filters[slot], by: amount) }
    }

    /// The muffle band: a low-pass that comes down from 8 kHz (nothing much) to 500 Hz
    /// (a door shut on the sound) as `amount` goes from 0 to 1, bypassed at 0.
    static func muffle(_ eq: AVAudioUnitEQ, by amount: Float) {
        guard eq.bands.count > 3 else { return }
        let band = eq.bands[3]
        band.filterType = .lowPass
        let clamped = min(1, max(0, amount))
        if clamped < 0.01 {
            band.bypass = true
            return
        }
        band.frequency = Float(8000 * pow(500.0 / 8000.0, Double(clamped)))
        band.bypass = false
    }

    public func setGain(_ gain: Float, slot: Int) {
        // Nothing to keep before the engine starts: the player sets every gain again then.
        guard let graph, graph.players.indices.contains(slot) else { return }
        graph.players[slot].volume = min(1, max(0, gain))
        // A player's volume stops at 1: what is asked above that comes from the slot's
        // filter, as gain in dB (up to 16).
        let filter = graph.filters[slot]
        let boost: Float = gain > 1 ? min(16, 20 * log10(gain)) : 0
        if abs(filter.globalGain - boost) > 0.05 { filter.globalGain = boost }
    }

    public func playOnce(_ url: URL, gain: Float, filter: AmbienceFilter) throws {
        guard let graph, graph.engine.isRunning else { throw AmbienceError.engineNotRunning }
        let file = try AVAudioFile(forReading: url)
        let format = file.processingFormat
        let oncePlayer = graph.oncePlayer
        oncePlayer.stop()
        if let connected = graph.onceFormat, connected.sampleRate == format.sampleRate, connected.channelCount == format.channelCount {
            // Same shape as before: keep the connection.
        } else {
            graph.engine.disconnectNodeOutput(oncePlayer)
            graph.engine.connect(oncePlayer, to: graph.onceFilter, format: format)
            graph.onceFormat = format
        }
        Self.configure(graph.onceFilter, for: filter)
        withLock { onceGeneration += 1 }
        oncePlayer.volume = min(1, max(0, gain))
        oncePlayer.scheduleFile(file, at: nil, completionHandler: nil)
        try startNode(oncePlayer, in: graph)
    }

    public func stopOnce(fade: TimeInterval) {
        guard let oncePlayer = graph?.oncePlayer, oncePlayer.isPlaying else { return }
        let token: Int = withLock {
            onceGeneration += 1
            return onceGeneration
        }
        let steps = max(1, Int((fade * 20).rounded(.up)))
        let start = oncePlayer.volume
        let interval = max(0.005, fade / Double(steps))
        func step(_ index: Int) {
            guard withLock({ onceGeneration == token }) else { return }
            if index >= steps {
                oncePlayer.stop()
                return
            }
            oncePlayer.volume = start * Float(steps - index) / Float(steps)
            DispatchQueue.global(qos: .userInitiated).asyncAfter(deadline: .now() + interval) { [weak self] in
                guard self != nil else { return }
                step(index + 1)
            }
        }
        step(1)
    }

    // MARK: - Looping

    private func scheduleLoop(_ slot: Int, on player: AVAudioPlayerNode, file: AVAudioFile, token: Int) {
        player.scheduleFile(file, at: nil, completionCallbackType: .dataConsumed) { [weak self, weak player] _ in
            guard let self, let player, self.withLock({ self.generations[slot] == token }) else { return }
            self.scheduleLoop(slot, on: player, file: file, token: token)
        }
    }

    @discardableResult
    private func bump(_ slot: Int) -> Int {
        withLock {
            generations[slot] += 1
            return generations[slot]
        }
    }

    // MARK: - Graph

    private func buildGraph() throws -> Graph {
        let graph = Graph(slotCount: slotCount)
        let engine = graph.engine
        if let offline {
            try engine.enableManualRenderingMode(.offline, format: offline.format, maximumFrameCount: offline.maximumFrameCount)
        }
        engine.attach(graph.mixer)
        let standard = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 2)
        for slot in 0..<slotCount {
            let (player, filter) = (graph.players[slot], graph.filters[slot])
            engine.attach(player)
            engine.attach(filter)
            player.volume = 0
            Self.configure(filter, for: .standard)
            engine.connect(player, to: filter, format: standard)
            engine.connect(filter, to: graph.mixer, fromBus: 0, toBus: slot, format: standard)
            graph.formats[slot] = standard
            fit(slot, into: graph)
        }
        engine.attach(graph.oncePlayer)
        engine.attach(graph.onceFilter)
        graph.oncePlayer.volume = 0
        Self.configure(graph.onceFilter, for: .standard)
        engine.connect(graph.oncePlayer, to: graph.onceFilter, format: standard)
        engine.connect(graph.onceFilter, to: graph.mixer, fromBus: 0, toBus: slotCount, format: standard)
        graph.onceFormat = standard
        connectOutput(of: graph)
        engineObserver = notifications.addObserver(
            forName: .AVAudioEngineConfigurationChange,
            object: engine,
            queue: nil
        ) { [weak self] _ in
            guard let self else { return }
            self.withLock {
                for slot in 0..<self.slotCount { self.generations[slot] += 1 }
                self.outputChanged = true
            }
            self.delegate?.ambienceBackend(self, needsRestart: .configurationChange)
        }
        self.graph = graph
        return graph
    }

    private func connectOutput(of graph: Graph) {
        let engine = graph.engine
        let rate = offline != nil ? engine.manualRenderingFormat.sampleRate : engine.outputNode.outputFormat(forBus: 0).sampleRate
        let format = AVAudioFormat(standardFormatWithSampleRate: rate > 0 ? rate : 44_100, channels: 2)
        engine.disconnectNodeOutput(graph.mixer)
        engine.connect(graph.mixer, to: engine.mainMixerNode, format: format)
    }

    static func configure(_ eq: AVAudioUnitEQ, for filter: AmbienceFilter) {
        eq.globalGain = 0
        let presence = eq.bands[0]
        presence.filterType = .parametric
        presence.bypass = false
        let shelf = eq.bands[1]
        shelf.filterType = .highShelf
        shelf.bypass = false
        let lowPass = eq.bands[2]
        lowPass.filterType = .lowPass
        if eq.bands.count > 3 {
            eq.bands[3].filterType = .lowPass
            eq.bands[3].bypass = true
        }
        switch filter {
        case .standard:
            // A light presence dip, so the words stay on top. A deeper one (6 dB) took out the
            // part of a sound a phone's speaker plays best, and the scene vanished under speech.
            presence.frequency = 2500
            presence.bandwidth = 2
            presence.gain = -3
            shelf.frequency = 7000
            shelf.gain = -1.5
            lowPass.bypass = true
        case .speechSafe:
            // 1 to 4 kHz is where words are made out; take it well down and roll off the
            // top, so a crowd is a murmur, not voices.
            presence.frequency = 2000
            presence.bandwidth = 2
            presence.gain = -12
            shelf.frequency = 5000
            shelf.gain = -6
            lowPass.frequency = 6000
            lowPass.bypass = false
        }
    }

    private func observeSession() {
        #if os(iOS) || os(tvOS) || os(visionOS)
        let session = AVAudioSession.sharedInstance()
        sessionObservers.append(notifications.addObserver(
            forName: AVAudioSession.interruptionNotification, object: session, queue: nil
        ) { [weak self] notification in
            guard let self,
                  let raw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  AVAudioSession.InterruptionType(rawValue: raw) == .ended
            else { return }
            self.withLock { for slot in 0..<self.slotCount { self.generations[slot] += 1 } }
            self.delegate?.ambienceBackend(self, needsRestart: .interruptionEnded)
        })
        sessionObservers.append(notifications.addObserver(
            forName: AVAudioSession.routeChangeNotification, object: session, queue: nil
        ) { [weak self] notification in
            guard let self else { return }
            let raw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
            switch raw.flatMap(AVAudioSession.RouteChangeReason.init(rawValue:)) {
            case .oldDeviceUnavailable?:
                self.delegate?.ambienceBackend(self, routeDidChange: self.currentRoute, previousOutputLost: true)
            case .newDeviceAvailable?, .override?, .routeConfigurationChange?, .wakeFromSleep?, .noSuitableRouteForCategory?:
                self.delegate?.ambienceBackend(self, routeDidChange: self.currentRoute, previousOutputLost: false)
            default:
                break
            }
        })
        sessionObservers.append(notifications.addObserver(
            forName: AVAudioSession.mediaServicesWereResetNotification, object: session, queue: nil
        ) { [weak self] _ in
            guard let self else { return }
            self.delegate?.ambienceBackend(self, needsRestart: .mediaServicesReset)
        })
        #endif
    }

    #if os(iOS) || os(tvOS) || os(visionOS)
    static func route(of description: AVAudioSessionRouteDescription) -> OutputRoute {
        guard let port = description.outputs.first?.portType else { return .other }
        switch port {
        case .builtInSpeaker, .builtInReceiver: return .builtIn
        case .headphones, .lineOut, .usbAudio, .HDMI: return .wired
        case .bluetoothA2DP, .bluetoothLE, .bluetoothHFP: return .bluetooth
        case .airPlay: return .airPlay
        case .carAudio: return .carPlay
        default: return .other
        }
    }
    #endif

    private func withLock<T>(_ body: () -> T) -> T {
        lock.lock()
        defer { lock.unlock() }
        return body()
    }
}
#endif
