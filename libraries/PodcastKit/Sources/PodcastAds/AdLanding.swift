// LOFI-FORK: where the player lands around an ad (see FORK.md).
//
// A skip's end lands a quarter second before the first word of the show, and its start a quarter
// second before the ad's first word, so no word of the show is clipped. An ad whose first word
// is in the first seconds of an episode begins at zero (SponsorBlock's rule for a segment at the
// start); one whose first word comes later (theme music or a cold open before it) does not.
// When nobody speaks for a while after an ad, the show is back with its music and not with its next
// word: some of the music is heard, the seconds before the show speaks. And a break that begins with
// the show's own farewell ("We'll be right back") is skipped from after those words.
import Foundation
import PodcastTranscripts

enum AdLanding {
  /// How far a time may lie before a line's first word and still count as at it.
  private static let tolerance = 0.01
  /// How far a word may start before an ad's end and still be the show's: Apple's word ends run
  /// on into the next word, so the ad's last word can end a little after the show's first word
  /// starts. A word that starts later than this before the end is the ad's.
  private static let endTolerance = 0.1
  /// A farewell before a break and the music after it are heard for at most this long. It is under
  /// the five seconds of a break that may be heard, for where the farewell counts as the break's.
  private static let longestFarewell = 4.75
  /// No music between an ad and the show is longer than this. Where nobody speaks for longer, the
  /// transcript may lack something the show said.
  private static let longestMusic = 40.0
  /// The skip begins this long before the first ad's first word, with the ad's own music.
  private static let beforeFirstAd = 3.0

  /// The edges to skip for an ad that the lines say runs from `start` to `end`. With no words to
  /// go by (a transcript with only lines) the times stay as they are.
  static func edges(
    start: Double, end: Double, words: [TranscriptWord]
  ) -> (start: Double, end: Double) {
    (landingStart(start, words: words), landingEnd(end, words: words))
  }

  /// The latest end of a skip that nobody speaks after: a while after the last word that starts
  /// before `end`, or after more music, that while before the next word. Nil when there is no such
  /// last word.
  static func quietEnd(_ end: Double, words: [TranscriptWord]) -> Double? {
    let at = firstIndex(startingAtOrAfter: end - endTolerance, in: words)
    guard at > 0 else { return nil }
    let last = words[at - 1].end
    guard at < words.count, words[at].start - last <= longestMusic else { return last + AdRules.landAfter }
    return max(last + AdRules.landAfter, words[at].start - AdRules.landAfter)
  }

  /// Where the skip of a break with these lines begins when the first of them only say that the
  /// break comes: after them and shortly before the first ad speaks. Nil when the break begins with
  /// an ad or with a long farewell, when no ad follows, and at the top of the episode.
  static func afterFarewell(_ lines: ArraySlice<TranscriptLine>) -> Double? {
    let farewell = lines.prefix { AdSignals.leadsIntoBreak($0.text) }
    guard let first = farewell.first, let last = farewell.last, farewell.endIndex < lines.endIndex,
      first.start > AdRules.topOfEpisode, last.end - first.start <= longestFarewell
    else { return nil }
    let firstAd = lines[farewell.endIndex].start
    return min(max(last.end, firstAd - beforeFirstAd), first.start + longestFarewell)
  }

  /// The index of the first word that starts at or after `time`. The words are in order.
  private static func firstIndex(
    startingAtOrAfter time: Double, in words: [TranscriptWord]
  ) -> Int {
    var low = 0
    var high = words.count
    while low < high {
      let mid = (low + high) / 2
      if words[mid].start < time { low = mid + 1 } else { high = mid }
    }
    return low
  }

  /// With F the first word of the ad and P the word before it: a quarter second before F, but
  /// not before P ends. Zero when F starts in the first seconds of the episode. With no P and F
  /// later (music or a cold open that has no words), a quarter second before F.
  private static func landingStart(_ time: Double, words: [TranscriptWord]) -> Double {
    let at = firstIndex(startingAtOrAfter: time - tolerance, in: words)
    guard at < words.count else { return time }
    let first = words[at]
    if first.start <= AdRules.topOfEpisode { return 0 }
    guard at > 0 else { return max(0, first.start - AdRules.landBefore) }
    return min(first.start, max(words[at - 1].end, first.start - AdRules.landBefore))
  }

  /// With L the last word that starts before the end (less `endTolerance`) and N the word after
  /// it: a quarter second before N, but not before L starts. L's own end when there is no N.
  private static func landingEnd(_ time: Double, words: [TranscriptWord]) -> Double {
    let at = firstIndex(startingAtOrAfter: time - endTolerance, in: words)
    guard at > 0 else { return time }
    let last = words[at - 1]
    guard at < words.count else { return last.end }
    return max(last.start, words[at].start - AdRules.landBefore)
  }
}
