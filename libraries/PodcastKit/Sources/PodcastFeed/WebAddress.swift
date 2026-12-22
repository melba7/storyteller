import Foundation

extension URL {
  /// A plain http address as its https twin. Any other address is returned as it is.
  public var upgradedToHTTPS: URL {
    guard scheme?.lowercased() == "http",
      var parts = URLComponents(url: self, resolvingAgainstBaseURL: false)
    else { return self }
    parts.scheme = "https"
    return parts.url ?? self
  }

  /// Where to fetch this from, in the order to try: a plain http address over https first, and
  /// then as it was given, for a server that has no https at all.
  public var addressesToTry: [URL] {
    let secure = upgradedToHTTPS
    return secure == self ? [self] : [secure, self]
  }
}
