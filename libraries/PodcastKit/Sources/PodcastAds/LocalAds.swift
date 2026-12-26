// LOFI-FORK: the ads the phone finds by itself, without Apple's model (see FORK.md).
import Foundation
import PodcastTranscripts

/// The finders that need no model of Apple's and no network. The ad net the Mac taught (`AdNet`),
/// with the ad reader beside it when the phone has one (`AdReader`), finds them alone: the others
/// only made it worse on episodes it had never seen. Without a net they are the word rules for
/// sponsor ads and the hosts' own plugs (`AdHeadRules`), the word rules for promos
/// (`AdPromoRules`) and the small word model (`AdWordModel`), when the phone has that one.
public struct LocalAds: Sendable {
  /// Which finders take part when there is no net. The scorecard turns them on one at a time.
  public struct Layers: OptionSet, Sendable {
    public let rawValue: Int
    public init(rawValue: Int) { self.rawValue = rawValue }
    public static let rules = Layers(rawValue: 1)
    public static let promoRules = Layers(rawValue: 2)
    public static let model = Layers(rawValue: 4)
    public static let all: Layers = [.rules, .promoRules, .model]
  }

  public var net: AdNet?
  public var model: AdWordModel?
  public var layers: Layers

  public init(net: AdNet? = nil, model: AdWordModel? = nil, layers: Layers = .all) {
    self.net = net
    self.model = model
    self.layers = layers
  }

  /// The same finders, told what was said in the episodes heard before. It is only asked for when
  /// the ad reader was taught to make use of it.
  public func told(_ said: () -> SaidBefore) -> LocalAds {
    guard net?.reader?.isTold == true else { return self }
    var told = self
    told.net?.said = said()
    return told
  }

  /// The same finders without the ad reader, which needs some seconds for an episode: for the
  /// Mac's work on thousands of them, where the net's own answer will do.
  var withoutReader: LocalAds {
    var quick = self
    quick.net?.reader = nil
    return quick
  }

  /// The runs of lines that are an ad, a promo, a plug or credits. `show` is the id of the show when
  /// it is known, and `episodeDuration` the length of the whole episode (the lines may be only its
  /// start: `growing`). The app asks `ads`, which also knows how to clean up what the net found.
  func ranges(
    lines: [NumberedLine], show: String? = nil, sponsors: [SponsorName] = [],
    episodeDuration: Double? = nil, growing: Bool = false
  ) -> [AdRange] {
    if let net {
      var spoken: [AdRange] = []
      for span in net.spans(
        lines: lines, show: show, duration: episodeDuration, growing: growing)
      {
        guard let kind = AdKind(sort: span.sort) else { continue }
        for piece in Self.pieces(of: span, in: lines) {
          spoken.append(
            AdRange(
              startLine: piece.lowerBound, endLine: piece.upperBound, advertiser: "", kind: kind,
              confidence: span.sure ? .sure : .unsure))
        }
      }
      return spoken
    }
    var found: [AdRange] = []
    if layers.contains(.rules) { found += AdHeadRules.find(lines: lines, sponsors: sponsors) }
    if layers.contains(.promoRules) { found += AdPromoRules.find(lines: lines) }
    // What the rules say about each line, by index.
    let byRules: [Label?] = lines.map { line in
      let covering = found.filter { $0.startLine <= line.number && line.number <= $0.endLine }
      guard let kind = covering.map(\.kind).min(by: { AdJoin.rank($0) < AdJoin.rank($1) }) else {
        return nil
      }
      let same = covering.filter { $0.kind == kind }
      return Label(
        kind: kind, confidence: same.map(\.confidence).max() ?? .unsure,
        advertiser: same.first { !$0.advertiser.isEmpty }?.advertiser ?? "")
    }
    var labels = byRules
    if layers.contains(.model), let model {
      for span in model.spans(lines: lines, duration: episodeDuration) {
        guard let kind = AdKind(sort: span.sort) else { continue }
        let inside = lines.indices.filter {
          span.firstLine <= lines[$0].number && lines[$0].number <= span.lastLine
        }
        for at in inside {
          if var rule = byRules[at] {
            if span.sure { rule.confidence = .sure }
            labels[at] = rule
          } else {
            // A line with no rule keeps the kind of its own piece of the span, so credits are
            // never taken for an ad (or an ad for credits) because a rule line is near.
            labels[at] = Label(kind: kind, confidence: .unsure, advertiser: "")
          }
        }
      }
    }
    return Self.runs(of: labels, lines: lines)
  }

  /// The longest piece of a break (seconds), with room for where its edges land.
  private static let longest = AdRules.maxLength - 10

  /// The lines of one of the net's runs. A run longer than an ad may be (`AdRules.maxLength`) is
  /// a break of many ads: it comes in pieces, cut between two lines, which are joined again as ads
  /// (`AdJoin`).
  private static func pieces(of span: AdWordModel.Span, in lines: [NumberedLine]) -> [ClosedRange<Int>] {
    var result: [ClosedRange<Int>] = []
    var start = 0.0
    for line in lines where span.firstLine <= line.number && line.number <= span.lastLine {
      if let last = result.last, line.end - start <= longest {
        result[result.count - 1] = last.lowerBound...line.number
      } else {
        result.append(line.number...line.number)
        start = line.start
      }
    }
    return result
  }

  /// What is known about one line.
  private struct Label {
    var kind: AdKind
    var confidence: AdConfidence
    var advertiser: String
  }

  /// Neighbouring lines of one kind as one range.
  private static func runs(of labels: [Label?], lines: [NumberedLine]) -> [AdRange] {
    var result: [AdRange] = []
    var at = 0
    while at < labels.count {
      guard let first = labels[at] else {
        at += 1
        continue
      }
      var last = at
      var range = AdRange(
        startLine: lines[at].number, endLine: lines[at].number, advertiser: first.advertiser,
        kind: first.kind, confidence: first.confidence)
      while last + 1 < labels.count, let next = labels[last + 1], next.kind == first.kind {
        last += 1
        if range.advertiser.isEmpty { range.advertiser = next.advertiser }
        range.confidence = max(range.confidence, next.confidence)
      }
      range.endLine = lines[last].number
      result.append(range)
      at = last + 1
    }
    return result
  }

  /// The remembered ads that count beside the ads this finder found in the same words (`found`).
  /// Without the net all of them do. The net has learned the words of the ads that come back and
  /// also where a break begins and ends, so with it a remembered ad counts only where the net
  /// found nothing: what the listener taught the phone still works, and no break gets longer. An ad
  /// that the words end in (`KnownAdUse.provisional`) counts in any case, for its guessed end.
  public func counted(_ remembered: KnownAdUse, beside found: [FoundAd]) -> [FoundAd] {
    guard net != nil else { return remembered.ads }
    return remembered.ads.filter { ad in
      remembered.provisional.contains(ad)
        || !found.contains { $0.start < ad.end + Self.beside && ad.start < $0.end + Self.beside }
    }
  }

  /// A remembered ad this near to one of the net's (seconds) belongs to the same break.
  private static let beside = 2.0

  /// The same as ads in seconds, cleaned up the way a detector's answers are. `growing` says that
  /// the transcript is only the start of an episode that is still being heard: an ad that is open
  /// where its words stop so far needs more proof then (`AdNetSpans.runs`).
  public func ads(
    transcript: Transcript, show: String? = nil, sponsors: [SponsorName] = [],
    episodeDuration: Double? = nil, growing: Bool = false
  ) -> [FoundAd] {
    let lines = AdChunker.number(transcript.lines)
    return AdCleanup.run(
      ranges: ranges(
        lines: lines, show: show, sponsors: sponsors, episodeDuration: episodeDuration,
        growing: growing),
      transcript: transcript, weighed: net != nil)
  }
}
