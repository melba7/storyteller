// LOFI-FORK: chapters made from a finished transcript (see FORK.md). Plain values only.
//
// For an episode that has no chapters of its own. The cuts are where the talk changes subject
// (ChapterValleys), kept to what a listener can use: a chapter starts at 0, an ad's end is a
// cut (unless the talk around it is too short to be a chapter: an ad is never a chapter of its
// own), no other cut lies inside an ad or in the 30 seconds after one, every chapter has at
// least 4 minutes that are not ad, and none is longer than 15 minutes. The same input
// always gives the same chapters.
import Foundation
import PodcastTranscripts

/// A chapter the phone made: where it starts and ends, and its first words for a title.
public struct MadeChapter: Sendable, Equatable {
  public var start: Double
  public var end: Double
  /// About the first 40 words of what is said in the chapter, ads left out.
  public var text: String

  public init(start: Double, end: Double, text: String) {
    self.start = start
    self.end = end
    self.text = text
  }
}

public enum ChapterMaker {
  /// A shorter episode is not cut into chapters.
  public static let minEpisode = 600.0
  /// A transcript with fewer lines is too thin to read subjects from.
  public static let minLines = 40
  /// Seconds of talk (not ad) every chapter has at least.
  public static let minChapter = 240.0
  /// The longest a chapter may be, ad or not.
  public static let maxChapter = 900.0
  /// Seconds after an ad's end where no other cut may lie.
  public static let quietAfterAd = 30.0
  public static let openingWords = 40

  private struct Cut {
    var time: Double
    var depth: Double
    var forced: Bool
  }

  /// The chapters of an episode, or none when it is shorter than 10 minutes or the transcript
  /// has fewer than 40 lines, or when fewer than two chapters result. `ads` are the ad spans (start, end) in seconds.
  public static func make(
    lines: [TranscriptLine], duration: Double, ads: [(start: Double, end: Double)]
  ) -> [MadeChapter] {
    guard duration.isFinite, duration >= minEpisode else { return [] }
    let ordered = usable(lines, duration: duration)
    guard ordered.count >= minLines else { return [] }
    let spans = cleanSpans(ads, duration: duration)
    let talk = ordered.filter { !isAd($0, spans) }
    let gaps = ChapterValleys.gaps(of: talk)

    // The ends of ads are cuts that stay; the deep valleys are the others.
    var cuts: [Cut] = []
    for span in spans {
      guard let line = talk.first(where: { $0.start >= span.end }), line.start > 0 else { continue }
      if !cuts.contains(where: { $0.time == line.start }) {
        cuts.append(Cut(time: line.start, depth: .infinity, forced: true))
      }
    }
    for gap in ChapterValleys.deep(gaps) where allowed(gap.time, spans) && gap.time > 0 {
      if !cuts.contains(where: { $0.time == gap.time }) {
        cuts.append(Cut(time: gap.time, depth: gap.depth, forced: false))
      }
    }
    cuts.sort { $0.time < $1.time }

    mergeShort(&cuts, spans: spans, duration: duration)
    splitLong(&cuts, gaps: gaps, talk: talk, spans: spans, duration: duration)

    // One chapter is no chapters.
    guard !cuts.isEmpty else { return [] }
    let starts = [0.0] + cuts.map(\.time)
    return starts.indices.map { index in
      let end = index + 1 < starts.count ? starts[index + 1] : duration
      return MadeChapter(
        start: starts[index], end: end,
        text: opening(of: talk, from: starts[index], to: end, words: openingWords))
    }
  }

  /// The first `words` words said between `start` and `end`, ads left out, for naming a chapter.
  public static func openingText(
    lines: [TranscriptLine], ads: [(start: Double, end: Double)], start: Double, end: Double,
    words: Int
  ) -> String {
    guard end.isFinite, start.isFinite else { return "" }
    let ordered = usable(lines, duration: end)
    let spans = cleanSpans(ads, duration: end)
    return opening(of: ordered.filter { !isAd($0, spans) }, from: start, to: end, words: words)
  }

  // MARK: Keeping to the rules

  /// Cuts are removed, weakest first, while a chapter has less than 4 minutes of talk. A cut at
  /// an ad's end goes only when a short chapter has no other cut to lose (it lies between two ad
  /// ends, or it is a pre-roll ad or a short end after the last ad): then the earliest such
  /// chapter joins the next one (the last joins the one before). So an ad is never a chapter of
  /// its own.
  private static func mergeShort(
    _ cuts: inout [Cut], spans: [(start: Double, end: Double)], duration: Double
  ) {
    while true {
      let starts = [0.0] + cuts.map(\.time)
      var weakest: Int?
      var stuck: Int?
      for chapter in starts.indices {
        let end = chapter < cuts.count ? cuts[chapter].time : duration
        guard talkTime(starts[chapter], end, spans) < minChapter else { continue }
        if stuck == nil { stuck = chapter < cuts.count ? chapter : chapter - 1 }
        // The cuts on both sides of this chapter: index chapter - 1 is its start, chapter its end.
        for side in [chapter - 1, chapter] where cuts.indices.contains(side) && !cuts[side].forced {
          guard let current = weakest else {
            weakest = side
            continue
          }
          if (cuts[side].depth, cuts[side].time) < (cuts[current].depth, cuts[current].time) {
            weakest = side
          }
        }
      }
      guard let remove = weakest ?? stuck, cuts.indices.contains(remove) else { return }
      cuts.remove(at: remove)
    }
  }

  /// A chapter over 15 minutes gets one more cut: the deepest valley inside it that leaves 4
  /// minutes of talk on each side, else the line start nearest its middle that does. With no such
  /// place (the transcript stops early, or has a long hole) it stays long: a long chapter is
  /// better than a sliver.
  private static func splitLong(
    _ cuts: inout [Cut], gaps: [ChapterGap], talk: [TranscriptLine],
    spans: [(start: Double, end: Double)], duration: Double
  ) {
    var stuck = Set<Double>()
    var changed = true
    while changed {
      changed = false
      let starts = [0.0] + cuts.map(\.time)
      for chapter in starts.indices {
        let start = starts[chapter]
        let end = chapter < cuts.count ? cuts[chapter].time : duration
        guard end - start > maxChapter, !stuck.contains(start) else { continue }
        let room = { (time: Double) -> Bool in
          time > start && time < end && allowed(time, spans)
            && talkTime(start, time, spans) >= minChapter && talkTime(time, end, spans) >= minChapter
        }
        let valley = gaps.filter { room($0.time) }.min { ($1.depth, $0.time) < ($0.depth, $1.time) }
        let middle = (start + end) / 2
        let nearest = talk.map(\.start).filter { room($0) }
          .min { (abs($0 - middle), $0) < (abs($1 - middle), $1) }
        var made: Cut?
        if let valley {
          made = Cut(time: valley.time, depth: valley.depth, forced: false)
        } else if let time = nearest {
          made = Cut(time: time, depth: 0, forced: false)
        }
        if let made {
          cuts.append(made)
          cuts.sort { $0.time < $1.time }
          changed = true
          break
        }
        stuck.insert(start)
      }
    }
  }

  // MARK: Lines and ads

  /// The lines that can be placed (finite times inside the episode), in a fixed order.
  private static func usable(_ lines: [TranscriptLine], duration: Double) -> [TranscriptLine] {
    lines.filter { $0.start.isFinite && $0.end.isFinite && $0.start >= 0 && $0.start < duration }
      .sorted { ($0.start, $0.end, $0.text) < ($1.start, $1.end, $1.text) }
  }

  /// The ad spans inside the episode, in order, with overlapping ones joined.
  private static func cleanSpans(
    _ ads: [(start: Double, end: Double)], duration: Double
  ) -> [(start: Double, end: Double)] {
    let inside = ads.filter { $0.start.isFinite && $0.end.isFinite && $0.end > $0.start }
      .map { (start: max(0, $0.start), end: min(duration, $0.end)) }
      .filter { $0.end > $0.start }
      .sorted { ($0.start, $0.end) < ($1.start, $1.end) }
    var joined: [(start: Double, end: Double)] = []
    for span in inside {
      if let last = joined.last, span.start <= last.end {
        joined[joined.count - 1].end = max(last.end, span.end)
      } else {
        joined.append(span)
      }
    }
    return joined
  }

  private static func isAd(_ line: TranscriptLine, _ spans: [(start: Double, end: Double)]) -> Bool {
    spans.contains { line.start >= $0.start && line.start < $0.end }
  }

  /// Whether a cut may lie at `time`: not inside an ad and not within 30 seconds after one. The
  /// cut at an ad's end is made on its own, not asked about here.
  private static func allowed(_ time: Double, _ spans: [(start: Double, end: Double)]) -> Bool {
    !spans.contains { ($0.start < time && time < $0.end) || ($0.end < time && time < $0.end + quietAfterAd) }
  }

  /// The seconds between `start` and `end` that are not ad.
  private static func talkTime(
    _ start: Double, _ end: Double, _ spans: [(start: Double, end: Double)]
  ) -> Double {
    let ads = spans.reduce(0.0) { $0 + max(0, min(end, $1.end) - max(start, $1.start)) }
    return max(0, end - start - ads)
  }

  private static func opening(
    of talk: [TranscriptLine], from start: Double, to end: Double, words: Int
  ) -> String {
    var taken: [Substring] = []
    for line in talk where line.start >= start && line.start < end {
      taken += line.text.split(whereSeparator: { $0.isWhitespace })
      if taken.count >= words { break }
    }
    return taken.prefix(words).joined(separator: " ")
  }
}
