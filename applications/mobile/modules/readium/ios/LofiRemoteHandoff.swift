// LOFI-FORK: this whole file belongs to the Storyteller Lofi fork (see FORK.md). It lets a
// playing podcast own the lock screen and the headphone buttons. The audiobook player
// registers its lock-screen handlers once at launch, so each of them asks this file first
// (the LOFI-FORK lines in AudiobookPlayerActor.swift): while the podcast player has set a
// handler here, the command goes to the podcast and the book does nothing.
//
// It lives in the Readium module because `AudiobookPlayerActor.pause()` is internal to it.
// The podcasts module (modules/podcasts) sets and clears the handler.

import Foundation
import MediaPlayer

/// A lock-screen or headphone command, in the shape both players understand.
public enum LofiRemoteCommand: Sendable {
    case play
    case pause
    case togglePlayPause
    case nextTrack
    case previousTrack
    case skipForward(Double)
    case skipBackward(Double)
    case changePosition(Double)
}

/// Who handles the remote commands while a podcast is the active player.
public final class LofiRemoteHandoff: @unchecked Sendable {
    public static let shared = LofiRemoteHandoff()

    private let lock = NSLock()
    private var podcastHandler: (@Sendable (LofiRemoteCommand) -> MPRemoteCommandHandlerStatus)?

    /// The podcast player takes the lock screen. Replaces any earlier handler.
    public func setPodcastHandler(
        _ handler: @escaping @Sendable (LofiRemoteCommand) -> MPRemoteCommandHandlerStatus
    ) {
        lock.lock()
        podcastHandler = handler
        lock.unlock()
    }

    /// Whether a podcast owns the lock screen now. The book then does not resume by itself after
    /// a call or Siri, because the podcast player does that for its own episode.
    public var podcastIsActive: Bool {
        lock.lock()
        defer { lock.unlock() }
        return podcastHandler != nil
    }

    /// The book gets the lock screen back.
    public func clearPodcastHandler() {
        lock.lock()
        podcastHandler = nil
        lock.unlock()
    }

    /// The podcast handler's answer, or nil when no podcast is the active player and the
    /// book should handle the command itself.
    public func handle(_ command: LofiRemoteCommand) -> MPRemoteCommandHandlerStatus? {
        lock.lock()
        let handler = podcastHandler
        lock.unlock()
        return handler?(command)
    }
}

extension AudiobookPlayerActor {
    /// Pauses the book because a podcast started playing.
    public func lofiPauseForPodcast() {
        pause()
    }

    /// Writes the book's lock-screen card again. The book writes it only when a track loads, so
    /// after a podcast held the card it has to be put back: a picture that is not this track's
    /// (the podcast's, or another book's) makes way for the book's cover, and the clock is set to
    /// the book's place.
    public func lofiRefreshCard() {
        guard let track = getCurrentTrack() else { return }
        let nowPlayingInfoCenter = MPNowPlayingInfoCenter.default()
        var nowPlayingInfo = nowPlayingInfoCenter.nowPlayingInfo ?? [String: Any]()
        if nowPlayingInfo[MPMediaItemPropertyAlbumTitle] as? String != track.bookTitle
            || nowPlayingInfo[MPMediaItemPropertyTitle] as? String != track.title
        {
            // The book's card starts with this entry (AudiobookPlayerActor.init).
            nowPlayingInfo = [MPNowPlayingInfoPropertyDefaultPlaybackRate: 1.0]
        }

        nowPlayingInfo[MPMediaItemPropertyAlbumTitle] = track.bookTitle
        nowPlayingInfo[MPMediaItemPropertyTitle] = track.title
        nowPlayingInfo[MPMediaItemPropertyArtist] = track.author
        nowPlayingInfo[MPMediaItemPropertyPlaybackDuration] = track.duration
        if track.narrator != nil {
            nowPlayingInfo[MPMediaItemPropertyComposer] = track.narrator
        }
        nowPlayingInfo[MPMediaItemPropertyAlbumTrackCount] = NSNumber(value: getTracks().count)
        nowPlayingInfo[MPNowPlayingInfoPropertyMediaType] = MPNowPlayingInfoMediaType.audio.rawValue
        nowPlayingInfo[MPNowPlayingInfoPropertyIsLiveStream] = NSNumber(value: false)
        nowPlayingInfo[MPNowPlayingInfoPropertyElapsedPlaybackTime] = getPosition()

        nowPlayingInfoCenter.nowPlayingInfo = nowPlayingInfo
        if nowPlayingInfo[MPMediaItemPropertyArtwork] == nil { lofiAddCover(of: track) }
    }

    /// Reads the book's cover and puts it on the card. The card may be a podcast's again by then,
    /// or another book's: those are left alone.
    private func lofiAddCover(of track: Track) {
        guard let address = track.coverUri?.url else { return }
        let book = track.bookTitle
        URLSession.shared.dataTask(with: address) { data, _, _ in
            let nowPlayingInfoCenter = MPNowPlayingInfoCenter.default()
            guard let data, let image = UIImage(data: data),
                  nowPlayingInfoCenter.nowPlayingInfo?[MPMediaItemPropertyAlbumTitle] as? String == book
            else { return }
            nowPlayingInfoCenter.nowPlayingInfo?[MPMediaItemPropertyArtwork] =
                MPMediaItemArtwork(boundsSize: image.size) { _ in image }
        }.resume()
    }

    /// Whether the book is playing right now (a narration hold counts as playing).
    public func lofiIsPlaying() -> Bool {
        getIsPlaying()
    }
}
