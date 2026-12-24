// LOFI-FORK: what the local finders are only half sure about (see FORK.md, AdAsks.swift and
// AdMaybes.swift). Foundation only.
import Foundation

/// The ad net gives the chances when the phone has one, and the word model otherwise.
extension LocalAds {
  /// Whether there is a model at all: the word rules give no chances.
  public var givesChances: Bool { net != nil || model != nil }

  /// The questions for the listener outside of `ads`, from the chance `from` (`AdAsks.questions`).
  public func questions(
    lines: [NumberedLine], show: String?, duration: Double?, from: Double = AdAsks.askFrom,
    outside ads: [FoundAd], source: String
  ) -> [FoundAd] {
    if let net {
      return AdAsks.questions(
        net: net, lines: lines, show: show, duration: duration, from: from, outside: ads,
        source: source)
    }
    guard let model else { return [] }
    return AdAsks.questions(
      model: model, lines: lines, duration: duration, from: from, outside: ads, source: source)
  }

  /// The weak spans outside of `ads`, which a tap on skip forward may confirm (`AdMaybes.weak`).
  public func weakSpans(
    lines: [NumberedLine], show: String?, duration: Double?, outside ads: [FoundAd], source: String
  ) -> [FoundAd] {
    if let net {
      return AdMaybes.weak(
        net: net, lines: lines, show: show, duration: duration, outside: ads, source: source)
    }
    guard let model else { return [] }
    return AdMaybes.weak(
      model: model, lines: lines, duration: duration, outside: ads, source: source)
  }
}
