// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The lock screen and headphone buttons for the podcast player: the Now Playing card and who
// answers the remote commands. The book registers its own handlers once at launch and asks
// LofiRemoteHandoff first, so while a podcast owns the lock screen its commands come here.
// When the book plays again it gets the card, the buttons and its skip intervals back.

import Foundation
import MediaPlayer
import PodcastChapters
import PodcastFeed
import PodcastPlayback
import Readium
import UIKit

/// The chapter that plays now, as the card needs it.
struct LockChapter: Equatable {
  /// The chapter's `key`: its start in milliseconds.
  var key: Int
  var title: String
  /// The chapter's own picture: a web address, or a file address of art read from the audio.
  var imageUrl: String?
}

@MainActor
final class PodcastLockScreen {
  /// The book's skip intervals (see AudiobookPlayerActor.init), put back when it plays.
  private static let bookForward: [NSNumber] = [30]
  private static let bookBack: [NSNumber] = [15]

  private(set) var owner = RemoteOwner()
  /// Handles a command from the lock screen or the headphones.
  var onCommand: (@MainActor (LofiRemoteCommand) -> Void)?
  /// A picture arrived: the player writes the whole card afresh, with the clock as it is now.
  var onNeedsPublish: (@MainActor () -> Void)?

  private var savedBookInfo: [String: Any]?
  private var title = ""
  private var showTitle = ""
  private var artwork: MPMediaItemArtwork?
  private var artworkTask: Task<Void, Never>?
  /// The second line as last written, so `bookStartedPlaying` can tell the card is still ours.
  private var artistLine = ""
  /// What the second line says for a moment in place of the chapter and the show.
  private var notice: String?
  private var noticeTask: Task<Void, Never>?
  /// The chapter whose picture is on the card (or being fetched), and that picture. The episode's
  /// cover returns when the chapter has none or ends. The whole chapter is kept, not its key, so
  /// chapters that arrive later with the same start and another picture are followed too.
  private var followed: LockChapter?
  private var chapterArtwork: MPMediaItemArtwork?
  private var chapterTask: Task<Void, Never>?

  /// A new episode: its card text, and its picture once that is ready: the cover saved with its
  /// download first, and only then the network (which also saves a cover, shrunk to 600 px).
  func setEpisode(episodeId: String, title: String, showTitle: String, artworkUrl: String?) {
    self.title = title
    self.showTitle = showTitle
    artistLine = showTitle
    artwork = nil
    artworkTask?.cancel()
    chapterTask?.cancel()
    say(nil)
    followed = nil
    chapterArtwork = nil
    PodcastCovers.shared.remember(artworkUrl, for: episodeId)
    let address = artworkUrl.flatMap { URL(string: $0) }
    artworkTask = Task { [weak self] in
      var jpeg = await PodcastCovers.saved(episodeId)
      if jpeg == nil, let address, PodcastNetwork.shared.hasConnection {
        jpeg = await PodcastCovers.fromNetwork(address, episodeId: episodeId)
      }
      guard let jpeg, !Task.isCancelled, let image = UIImage(data: jpeg) else { return }
      let artwork = Self.makeArtwork(image)
      self?.artwork = artwork
      if let self, self.owner.current == .podcast { self.onNeedsPublish?() }
    }
  }

  /// A podcast started playing: it owns the buttons and the card until the book plays.
  func podcastStartedPlaying() {
    guard owner.current != .podcast else { return }
    // Keep the book's card (once), so it can come back.
    if savedBookInfo == nil { savedBookInfo = MPNowPlayingInfoCenter.default().nowPlayingInfo }
    owner.podcastStartedPlaying()
    LofiRemoteHandoff.shared.setPodcastHandler { [weak self] command in
      Task { @MainActor in self?.onCommand?(command) }
      return .success
    }
    refreshSkipIntervals()
  }

  /// The skip buttons use the amounts from the listener's playback settings.
  func refreshSkipIntervals() {
    guard owner.current == .podcast else { return }
    let settings = PlaybackSettingsStore.current
    let commands = MPRemoteCommandCenter.shared()
    commands.skipForwardCommand.preferredIntervals = [NSNumber(value: settings.skipForward)]
    commands.skipBackwardCommand.preferredIntervals = [NSNumber(value: settings.skipBack)]
  }

  /// The book started playing: it gets the card, the buttons and its intervals back.
  func bookStartedPlaying() {
    owner.bookStartedPlaying()
    LofiRemoteHandoff.shared.clearPodcastHandler()
    let commands = MPRemoteCommandCenter.shared()
    commands.skipForwardCommand.preferredIntervals = Self.bookForward
    commands.skipBackwardCommand.preferredIntervals = Self.bookBack
    // Put the book's card back only while the card is still ours. If the book has already
    // written its own, leave it.
    let current = MPNowPlayingInfoCenter.default().nowPlayingInfo
    let stillOurs =
      current?[MPMediaItemPropertyTitle] as? String == title
      && current?[MPMediaItemPropertyArtist] as? String == artistLine
    if stillOurs {
      // With no saved card the podcast's must not stay up while the book plays.
      MPNowPlayingInfoCenter.default().nowPlayingInfo = savedBookInfo
      // The saved card may be an old book's or none: the book writes its own again.
      Task { await AudiobookPlayerActor.shared.lofiRefreshCard() }
    }
    savedBookInfo = nil
  }

  /// The second line says `text` for `seconds` ("Skipped ad (0:25)"), from the card's next write
  /// on. Nil ends it early.
  func say(_ text: String?, for seconds: Double = 0) {
    noticeTask?.cancel()
    noticeTask = nil
    notice = text
    guard text != nil else { return }
    noticeTask = Task { [weak self] in
      try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
      guard !Task.isCancelled, let self else { return }
      self.notice = nil
      if self.owner.current == .podcast { self.onNeedsPublish?() }
    }
  }

  /// Writes the card while the podcast owns it: elapsed time and rate follow play, pause,
  /// seeks and speed changes. The second line names the chapter that plays (with the show), and
  /// the chapter's own picture takes the place of the cover while it plays.
  func update(
    position: Double, duration: Double?, rate: Double, isPlaying: Bool, chapter: LockChapter? = nil
  ) {
    guard owner.current == .podcast else { return }
    followChapter(chapter)
    artistLine = notice ?? LockScreenLine.artist(chapter: chapter?.title, show: showTitle)
    var info: [String: Any] = [
      MPMediaItemPropertyTitle: title,
      MPMediaItemPropertyArtist: artistLine,
      MPNowPlayingInfoPropertyElapsedPlaybackTime: position,
      MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? rate : 0.0,
      MPNowPlayingInfoPropertyDefaultPlaybackRate: rate,
      MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
    ]
    if let duration, duration.isFinite, duration > 0 {
      info[MPMediaItemPropertyPlaybackDuration] = duration
    }
    if let shown = chapterArtwork ?? artwork { info[MPMediaItemPropertyArtwork] = shown }
    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
  }

  /// A new chapter began (or none): forgets the last chapter's picture and fetches this one's.
  /// The picture is shown only if it comes back while that chapter is still the one playing.
  /// It is shrunk like a cover, never saved, and a failure leaves the cover.
  private func followChapter(_ chapter: LockChapter?) {
    guard chapter != followed else { return }
    followed = chapter
    chapterTask?.cancel()
    chapterArtwork = nil
    guard let chapter, let address = chapter.imageUrl.flatMap({ URL(string: $0) }) else { return }
    chapterTask = Task { [weak self] in
      guard let jpeg = await Self.chapterPicture(address), !Task.isCancelled,
        let image = UIImage(data: jpeg)
      else { return }
      let made = Self.makeArtwork(image)
      // The picture is kept for its chapter even while the book owns the card, so it is there
      // when the podcast takes the card back; only the card's refresh waits for the owner.
      guard let self, self.followed == chapter else { return }
      self.chapterArtwork = made
      if self.owner.current == .podcast { self.onNeedsPublish?() }
    }
  }

  /// A chapter's picture, read and shrunk off the main thread. Nil when it cannot be had.
  nonisolated private static func chapterPicture(_ address: URL) async -> Data? {
    await Task.detached(priority: .utility) { () -> Data? in
      let data: Data?
      if address.isFileURL {
        data = try? Data(contentsOf: address, options: .mappedIfSafe)
      } else if PodcastNetwork.shared.hasConnection {
        data = await ArtworkLoader.data(address)
      } else {
        data = nil
      }
      return data.flatMap { PodcastCovers.shrunk($0) }
    }.value
  }

  /// Built outside the main actor: iOS calls the request handler on another thread, and a
  /// main-actor handler would crash there.
  nonisolated private static func makeArtwork(_ image: UIImage) -> MPMediaItemArtwork {
    MPMediaItemArtwork(boundsSize: image.size) { _ in image }
  }
}

/// Downloads a picture for the lock screen or for working out its colour.
enum ArtworkLoader {
  /// The most a picture may weigh. Real cover art is well under this.
  static let maxBytes = 15 * 1024 * 1024

  static func data(_ url: URL) async -> Data? {
    guard url.scheme == "http" || url.scheme == "https" else { return nil }
    for address in url.addressesToTry {
      if let data = await fetched(address) { return data }
    }
    return nil
  }

  private static func fetched(_ url: URL) async -> Data? {
    var request = URLRequest(url: url)
    request.timeoutInterval = 20
    guard let (data, response) = try? await URLSession.shared.data(for: request) else { return nil }
    if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) { return nil }
    return data.count <= maxBytes ? data : nil
  }

  static func image(_ url: URL) async -> UIImage? {
    guard let data = await data(url) else { return nil }
    return UIImage(data: data)
  }
}
