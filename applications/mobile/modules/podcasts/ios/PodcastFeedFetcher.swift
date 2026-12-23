// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
import Foundation
import PodcastFeed

/// Why a feed could not be downloaded. The message is shown to the listener as it is.
struct PodcastFetchError: LocalizedError {
  let message: String
  var errorDescription: String? { message }
}

/// What a feed read found: nothing new since the `known` copy, or the feed's bytes and its mark.
enum FeedDownload: Sendable {
  case unchanged
  case fresh(Data, FeedMark)
}

enum PodcastFeedFetcher {
  /// The most a feed may weigh. Real feeds are well under this.
  static let maxBytes = 30 * 1024 * 1024

  /// Feeds are fetched here: the idle timeout of each request stays, and a feed that keeps
  /// trickling in is cut off after 90 seconds, so it does not hold a refresh slot forever.
  private static let session: URLSession = {
    let config = URLSessionConfiguration.default
    config.timeoutIntervalForResource = 90
    return URLSession(configuration: config)
  }()

  /// With `known`, the server is asked whether the feed changed since then. A "not modified"
  /// answer, or a full answer with the same bytes, is `.unchanged`.
  static func download(_ address: String, known: FeedMark? = nil) async throws -> FeedDownload {
    let trimmed = address.trimmingCharacters(in: .whitespacesAndNewlines)
    guard let url = URL(string: trimmed), let scheme = url.scheme?.lowercased(),
      scheme == "http" || scheme == "https", url.host != nil
    else {
      throw PodcastFetchError(message: "That isn't a web link.")
    }

    // A plain http link is tried over https first. The app now allows plain http, so the
    // original address is the second try, for a feed that has no https at all.
    if scheme == "http", var secure = URLComponents(url: url, resolvingAgainstBaseURL: false) {
      secure.scheme = "https"
      if let secureURL = secure.url, let result = try? await loadAnyEncoding(secureURL, known: known)
      {
        return result
      }
    }
    do {
      return try await loadAnyEncoding(url, known: known)
    } catch let error as URLError {
      throw PodcastFetchError(message: plainMessage(error))
    }
  }

  /// Some servers say a feed is compressed and then send it plain or broken, and iOS gives up
  /// with "cannot decode raw data" (a big show's feed did, 2026-12-22). Asked again for the feed
  /// uncompressed, they send it whole.
  private static func loadAnyEncoding(_ url: URL, known: FeedMark?) async throws -> FeedDownload {
    do {
      return try await load(url, known: known, compressed: true)
    } catch let error as URLError
      where error.code == .cannotDecodeRawData || error.code == .cannotDecodeContentData
    {
      return try await load(url, known: known, compressed: false)
    }
  }

  /// Words for the listener instead of iOS's own ("cannot decode raw data").
  static func plainMessage(_ error: URLError) -> String {
    switch error.code {
    case .notConnectedToInternet, .networkConnectionLost, .dataNotAllowed:
      return "No internet connection. Try again when you're online."
    case .timedOut:
      return "The podcast's server took too long to answer. Try again later."
    case .cannotFindHost, .cannotConnectToHost, .dnsLookupFailed:
      return "The podcast's server can't be reached right now."
    case .secureConnectionFailed, .serverCertificateUntrusted, .serverCertificateHasBadDate,
      .serverCertificateNotYetValid, .serverCertificateHasUnknownRoot:
      return "The podcast's server has a security problem, so iOS won't open it."
    case .cannotDecodeRawData, .cannotDecodeContentData, .cannotParseResponse,
      .badServerResponse:
      return "The podcast's server sent a feed that can't be read. Try again later."
    default:
      return "The feed couldn't be loaded. Try again later."
    }
  }

  private static func load(_ url: URL, known: FeedMark?, compressed: Bool) async throws
    -> FeedDownload
  {
    var request = URLRequest(url: url)
    request.timeoutInterval = 30
    // A refresh must see an episode published a minute ago, whatever the server's cache headers.
    request.cachePolicy = .reloadIgnoringLocalCacheData
    request.setValue("StorytellerLofi/1.0 podcast client", forHTTPHeaderField: "User-Agent")
    request.setValue(
      "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      forHTTPHeaderField: "Accept")
    for (name, value) in known?.requestHeaders ?? [:] {
      request.setValue(value, forHTTPHeaderField: name)
    }
    if !compressed { request.setValue("identity", forHTTPHeaderField: "Accept-Encoding") }

    let bytes: URLSession.AsyncBytes
    let response: URLResponse
    do {
      (bytes, response) = try await session.bytes(for: request)
    } catch let error as URLError where error.code == .appTransportSecurityRequiresSecureConnection {
      // Only if the build's App Transport Security setting ever stops allowing plain http.
      throw PodcastFetchError(message: "This feed only works over plain http, which iOS blocks.")
    }
    // "Not modified" is only an answer to a question that was asked.
    if known != nil, (response as? HTTPURLResponse)?.statusCode == 304 { return .unchanged }
    if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
      throw PodcastFetchError(
        message: "The podcast's server answered with status \(http.statusCode).")
    }
    let tooBig = PodcastFetchError(message: "This feed is too big to read.")
    if response.expectedContentLength > Int64(maxBytes) { throw tooBig }
    // Read with the cap as it arrives: an episode's MP3 or a live radio link pasted as a feed
    // would otherwise be held in memory whole (a stream never ends) before the size is checked.
    var data = Data()
    if response.expectedContentLength > 0 {
      data.reserveCapacity(Int(response.expectedContentLength))
    }
    // Gathered in chunks: appending to Data one byte at a time is slow for a big feed.
    var chunk = [UInt8]()
    chunk.reserveCapacity(64 * 1024)
    for try await byte in bytes {
      chunk.append(byte)
      if chunk.count == 64 * 1024 {
        data.append(contentsOf: chunk)
        chunk.removeAll(keepingCapacity: true)
        if data.count > maxBytes { throw tooBig }
      }
    }
    data.append(contentsOf: chunk)
    if data.count > maxBytes { throw tooBig }
    let http = response as? HTTPURLResponse
    let mark = FeedMark(
      etag: http?.value(forHTTPHeaderField: "ETag"),
      lastModified: http?.value(forHTTPHeaderField: "Last-Modified"), data: data)
    if let known, known.sameContent(as: mark) { return .unchanged }
    return .fresh(data, mark)
  }
}
