import Foundation

/// What the phone remembers about the last copy of a feed it read: the server's two validators
/// and a fingerprint of the bytes. With it the next read can ask "has this changed?" and, when
/// the server answers with the whole feed anyway, still tell that nothing is new.
public struct FeedMark: Codable, Equatable, Sendable {
  public var etag: String?
  public var lastModified: String?
  /// See `hash(of:)`.
  public var hash: String

  /// A fingerprint of the bytes: a 64-bit FNV-1a as 16 lowercase hex digits, a dash and the byte
  /// count. It is no security check, only a cheap way to see that a feed is the same as before.
  public static func hash(of data: Data) -> String {
    var value: UInt64 = 0xcbf2_9ce4_8422_2325
    // Read through the bytes in place: a feed can be several megabytes.
    data.withUnsafeBytes { bytes in
      for byte in bytes {
        value ^= UInt64(byte)
        value = value &* 0x0000_0100_0000_01b3
      }
    }
    let digits = String(value, radix: 16)
    return String(repeating: "0", count: 16 - digits.count) + digits + "-\(data.count)"
  }

  public init(etag: String?, lastModified: String?, data: Data) {
    self.etag = Self.clean(etag)
    self.lastModified = Self.clean(lastModified)
    self.hash = Self.hash(of: data)
  }

  /// Reads a mark saved with `json`. Nil for nothing, an empty or unreadable text, or a mark
  /// without a fingerprint.
  public init?(json: String?) {
    guard let json, !json.isEmpty,
      let mark = try? JSONDecoder().decode(FeedMark.self, from: Data(json.utf8)),
      !mark.hash.isEmpty
    else { return nil }
    self = mark
  }

  public var json: String {
    let data = (try? JSONEncoder().encode(self)) ?? Data()
    return String(decoding: data, as: UTF8.self)
  }

  /// The mark as one build of the app keeps it, with the build in front.
  public func kept(byBuild build: String) -> String {
    "\(build)|\(json)"
  }

  /// Reads a mark saved with `kept(byBuild:)`. A mark that another build kept reads as nil, so
  /// a build that reads more from a feed reads every feed in full once, changed or not.
  public init?(kept: String?, byBuild build: String) {
    let front = "\(build)|"
    guard let kept, kept.hasPrefix(front) else { return nil }
    self.init(json: String(kept.dropFirst(front.count)))
  }

  /// The headers that ask the server to answer "not modified" when nothing changed.
  public var requestHeaders: [String: String] {
    var headers: [String: String] = [:]
    if let etag { headers["If-None-Match"] = etag }
    if let lastModified { headers["If-Modified-Since"] = lastModified }
    return headers
  }

  public func sameContent(as other: FeedMark) -> Bool {
    hash == other.hash
  }

  private static func clean(_ value: String?) -> String? {
    guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty
    else { return nil }
    return trimmed
  }
}
