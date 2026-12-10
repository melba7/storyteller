// LOFI-FORK: playing an episode while it downloads (see FORK.md).
//
// An episode that is not downloaded plays from its own download as the bytes arrive, whatever
// the ad settings are, so the whole episode is saved and what is heard is the file that is then
// transcribed and checked for ads. The player asks for byte ranges; these are the rules for
// what can be answered from the file so far, what type to tell the player, and when to play
// this way at all. Plain values: AVFoundation's side is in the app's PodcastStreamDownload.
import Foundation

/// The bytes of a request that can be handed over now.
public struct StreamSlice: Sendable, Equatable {
  public var offset: Int64
  /// How many bytes, from `offset`, are on disk and asked for. Zero when there is nothing yet.
  public var length: Int64
  /// Handing these over finishes the request.
  public var complete: Bool

  public init(offset: Int64, length: Int64, complete: Bool) {
    self.offset = offset
    self.length = length
    self.complete = complete
  }
}

public enum StreamRules {
  /// What part of a request can be answered now. `offset` is where the request has got to and
  /// `length` the bytes it still wants (nil: to the end of the file). `available` is how many
  /// bytes of the file are on disk. `expected` is the file's whole length, nil while unknown;
  /// the caller sets it to `available` once the download has ended, so a request to the end
  /// then completes.
  public static func answerable(offset: Int64, length: Int64?, available: Int64, expected: Int64?)
    -> StreamSlice
  {
    let start = max(0, offset)
    var end: Int64? = expected
    if let length {
      let asked = start + max(0, length)
      end = min(asked, expected ?? asked)
    }
    let limit = min(available, end ?? available)
    let count = max(0, limit - start)
    let complete = end.map { start + count >= $0 } ?? false
    return StreamSlice(offset: start, length: count, complete: complete)
  }
}

public enum StreamContentType {
  private static let byExtension: [String: String] = [
    "mp3": "public.mp3", "m4a": "com.apple.m4a-audio", "m4b": "com.apple.m4a-audio",
    "mp4": "public.mpeg-4-audio", "aac": "public.aac-audio", "wav": "com.microsoft.waveform-audio",
    "aif": "public.aiff-audio", "aiff": "public.aiff-audio", "caf": "com.apple.coreaudio-format",
  ]

  /// The type to tell AVFoundation, as a UTI string. The response's MIME type decides, then
  /// the feed's, then the address's file extension; MP3 when none of them is known. The plain
  /// "audio/mp4" is MPEG-4 audio; the m4a types are Apple's m4a.
  public static func uti(responseType: String?, enclosureType: String?, url: URL?) -> String {
    for type in [responseType, enclosureType] {
      guard let ext = DownloadFile.knownExtension(forType: type) else { continue }
      if ext == "m4a" {
        let kind = (type ?? "").split(separator: ";").first?.lowercased() ?? ""
        if kind.trimmingCharacters(in: .whitespaces) == "audio/mp4" { return "public.mpeg-4-audio" }
      }
      return byExtension[ext] ?? "public.mp3"
    }
    return byExtension[DownloadFile.fileExtension(type: nil, url: url)] ?? "public.mp3"
  }
}

public enum StreamThroughDownload {
  /// Whether an episode plays from its own download. `asked` is the app saying so (the episode
  /// is a feed episode, whatever the ad settings are). Not for an added file or a preview
  /// (their ids are not folder names, or start with "file-"), not when the episode already has
  /// a download or one on its way (`hasDownload`), and with "Download only on Wi-Fi" on only
  /// while on Wi-Fi.
  public static func shouldUse(
    asked: Bool, episodeId: String, hasDownload: Bool, wifiOnly: Bool, onWiFi: Bool
  ) -> Bool {
    guard asked, !hasDownload, DownloadFile.isSafeEpisodeId(episodeId),
      !episodeId.hasPrefix("file-")
    else { return false }
    return !wifiOnly || onWiFi
  }
}

extension StreamThroughDownload {
  /// An automatic download (a new episode) that is still waiting or running. A plain stream
  /// would skip no ad while it runs, and it only saves the episode for later, so the player
  /// cancels it and plays through a download of its own, which is the same file made sooner.
  /// A download the listener asked for is left alone: it is the one they want.
  public static func givesWay(_ entry: DownloadEntry) -> Bool {
    guard entry.automatic else { return false }
    switch entry.state {
    case .queued, .downloading: return true
    case .downloaded, .failed: return false
    }
  }
}

public enum StreamScheme {
  /// The episode's address with its scheme replaced, so AVFoundation hands the request to the
  /// app's resource loader instead of fetching it. Nil for anything but http and https.
  public static func customURL(for url: URL) -> URL? {
    guard let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https",
      var parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
    else { return nil }
    parts.scheme = scheme == "https" ? "lofistreams" : "lofistream"
    return parts.url
  }
}

/// Carrying on a play-through download whose connection dropped. The new request asks for the
/// rest of the same file; the bytes are used only when the server proves it is that file, so
/// two halves of different recordings (ads inserted on the fly) are never joined.
public enum StreamResume {
  /// A download is carried on this many times in a row before it gives up.
  public static let maxResumes = 5

  /// A missing network is waited for this many times in a row (about ten minutes at the longest
  /// wait), so a tunnel or a lift does not end the download but a gone player cannot retry forever.
  public static let maxConnectivityWaits = 20

  /// Whether the failure is only that the phone has no usable network (no internet, data not
  /// allowed). Such a failure waits for the network and does not use up one of the resumes.
  public static func isConnectivity(_ failure: DownloadFailure) -> Bool {
    guard let code = failure.urlErrorCode else { return false }
    return code == -1009 || code == -1020
  }

  /// Whether a request that is waiting for the network is given up: only when nothing has arrived
  /// yet, so the player plays the plain address (which reports the network error at once). Once
  /// bytes are on disk the wait goes on, because a resume will carry on from them.
  ///
  /// With "Download only on Wi-Fi" on, Wi-Fi gone and another connection (mobile data) there, the
  /// wait is given up even with bytes on disk: the download waits for Wi-Fi and the player waits
  /// for the download, so the player plays the plain address instead. With no connection at all
  /// the plain address would wait too, so the wait goes on.
  public static func givesUpWaiting(
    available: Int64, wifiOnly: Bool = false, onWiFi: Bool = true, hasConnection: Bool = true
  ) -> Bool {
    if available == 0 { return true }
    return wifiOnly && !onWiFi && hasConnection
  }

  /// What `If-Range` carries: a strong ETag, else Last-Modified, else nil (the file cannot be
  /// proved the same, so it is not resumed). A weak ETag (`W/`) is not a proof of the same bytes.
  public static func validator(etag: String?, lastModified: String?) -> String? {
    if let tag = etag?.trimmingCharacters(in: .whitespaces), !tag.isEmpty, !tag.hasPrefix("W/") {
      return tag
    }
    if let date = lastModified?.trimmingCharacters(in: .whitespaces), !date.isEmpty { return date }
    return nil
  }

  /// The first byte of a `Content-Range: bytes 100-999/1000` header, nil for anything else.
  public static func contentRangeStart(_ header: String?) -> Int64? {
    guard let header else { return nil }
    let parts = header.trimmingCharacters(in: .whitespaces).split(separator: " ", maxSplits: 1)
    guard parts.count == 2, parts[0].lowercased() == "bytes",
      let first = parts[1].split(separator: "-").first
    else { return nil }
    return Int64(first)
  }

  /// Whether the answer to the resuming request continues exactly where the file on disk ends.
  public static func accepts(status: Int, contentRange: String?, available: Int64) -> Bool {
    status == 206 && contentRangeStart(contentRange) == available
  }

  /// The headers of the resuming request.
  public static func headers(available: Int64, validator: String) -> [String: String] {
    ["Range": "bytes=\(available)-", "If-Range": validator, "Accept-Encoding": "identity"]
  }

  /// Whether a failed transfer is carried on: it dropped (not stopped or refused), part of the
  /// file is on disk, the file can be proved the same, and it has not been tried too often.
  public static func shouldResume(
    _ failure: DownloadFailure, available: Int64, validator: String?, resumes: Int, waits: Int = 0
  ) -> Bool {
    let tries = isConnectivity(failure) ? waits < maxConnectivityWaits : resumes < maxResumes
    guard available > 0, validator != nil, tries, !failure.diskFull,
      !failure.forceQuit, let code = failure.urlErrorCode,
      isConnectivity(failure) || DownloadRecovery.isDroppedConnection(code)
    else { return false }
    if let status = failure.httpStatus, !(200..<300).contains(status) { return false }
    return true
  }

  /// Seconds to wait before the next try when the network is missing.
  public static let connectivityDelay: Double = 30

  /// Seconds to wait before the next try: 2, 4, 8, ... and never more than 30.
  public static func delay(afterResumes resumes: Int) -> Double {
    min(30, Double(2 << min(max(0, resumes), 4)))
  }
}
