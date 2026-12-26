// LOFI-FORK: how a net's scores for each line become ads (see FORK.md and AdNet.swift).
// Foundation only.
import Foundation

/// The stretches of lines that are ads, from the seven scores of each line: the word model's five
/// classes (`AdWordModel.classes`), then how much the line looks like the first line of a break of
/// ads, and like the last.
///
/// The word model's own decoder looks at one line after the other and opens an ad where the
/// scores get high enough. This one weighs whole breaks: of all the ways to cut the lines into
/// show and ads it takes the best one, where every ad has to bring more than it costs to begin
/// and to end it, and the scores for a first and a last line pay part of that. So a lead-in with
/// weak words is still the start of the break it leads into, and one odd line in the middle of
/// the show is no ad.
enum AdNetSpans {
  /// The numbers the Mac chose on episodes the net never learned from.
  struct Settings: Codable, Equatable, Sendable {
    /// How sure the net has to be of a line, in log odds: more means fewer ads.
    var bias = 0.0
    /// What an ad has to bring for its first and its last line together with the scores for them.
    var enter = 0.0
    var leave = 4.0
    /// How much the scores for the first and the last line count.
    var edge = 0.6
    /// An ad whose lines are this likely on average is sure.
    var sure = 0.85

    var isUsable: Bool {
      [bias, enter, leave, edge].allSatisfy { $0.isFinite && abs($0) <= 100 } && (0...1).contains(sure)
    }
  }

  /// The runs of lines (indexes) that are a break, in order. `ad`, `first` and `last` hold a score
  /// for each line in log odds. `growing` says that the lines are only the start of an episode that
  /// is still being heard.
  static func runs(
    ad: [Double], first: [Double], last: [Double], settings s: Settings, growing: Bool = false
  ) -> [ClosedRange<Int>] {
    let n = ad.count
    guard n > 0, first.count == n, last.count == n else { return [] }
    func begins(_ t: Int) -> Double { s.edge * first[t] - s.enter }
    func ends(_ t: Int) -> Double { s.edge * last[t] - s.leave }
    // The best sum of a way that is in an ad at line t, and of one that is in the show, and
    // whether each came from an ad at the line before.
    var inAd = begins(0) + ad[0] - s.bias
    var inShow = 0.0
    var adCameFromAd = [Bool](repeating: false, count: n)
    var showCameFromShow = [Bool](repeating: false, count: n)
    for t in 1..<max(n, 1) {
      let new = inShow + begins(t)
      let over = inAd + ends(t - 1)
      adCameFromAd[t] = inAd >= new
      showCameFromShow[t] = inShow >= over
      inAd = max(inAd, new) + ad[t] - s.bias
      inShow = max(inShow, over)
    }
    var result: [ClosedRange<Int>] = []
    // An ad may run to the end of the episode, which costs nothing. Where only the words so far end
    // it pays for that as for any other end: the net knows least about the last lines, because it
    // has not heard what follows, and the show's first words would go with the ad before them.
    var upTo: Int? = inAd + max(ends(n - 1), growing ? -s.leave : 0) >= inShow ? n - 1 : nil
    for t in stride(from: n - 1, to: 0, by: -1) {
      if let end = upTo {
        if !adCameFromAd[t] {
          result.append(t...end)
          upTo = nil
        }
      } else if !showCameFromShow[t] {
        upTo = t - 1
      }
    }
    if let end = upTo { result.append(0...end) }
    return result.reversed()
  }

  /// The scores of two finders for one line as one row: the logarithms of the five classes' chances
  /// and the scores for a first and a last line, `share` of the second one's and the rest of the
  /// first one's.
  static func mix(_ one: [Float], _ other: [Float], share: Double) -> [Float] {
    let part = Float(share)
    return zip(level(one), level(other)).map { (1 - part) * $0 + part * $1 }
  }

  /// A row with the logarithms of its chances in place of the five classes' scores.
  private static func level(_ row: [Float]) -> [Float] {
    let classes = row.prefix(AdWordModel.classes.count)
    let top = classes.max() ?? 0
    let total = top + log(classes.reduce(0) { $0 + exp($1 - top) })
    return classes.map { $0 - total } + row.dropFirst(classes.count)
  }

  /// The five classes' chances of one line from its scores.
  static func chances(_ row: [Float]) -> [Double] {
    let scores = row.prefix(AdWordModel.classes.count).map(Double.init)
    let top = scores.max() ?? 0
    let powers = scores.map { exp($0 - top) }
    let total = powers.reduce(0, +)
    return powers.map { $0 / total }
  }

  /// The ads and the credits as the word model gives them: pieces of one kind each.
  static func find(
    rows: [[Float]], lines: [NumberedLine], settings: Settings, growing: Bool = false
  ) -> [AdWordModel.Span] {
    guard rows.count == lines.count, rows.allSatisfy({ $0.count == AdNetLines.outputs }) else { return [] }
    let chances = rows.map(Self.chances)
    let ad = chances.map { row -> Double in
      let p = min(max(row[1] + row[2] + row[3], 1e-6), 1 - 1e-6)
      return log(p) - log1p(-p)
    }
    let breaks = runs(
      ad: ad, first: rows.map { Double($0[5]) }, last: rows.map { Double($0[6]) }, settings: settings,
      growing: growing)
    return AdWordModel.spans(
      of: breaks, rows: chances, lines: lines,
      thresholds: AdWordModel.Thresholds(start: 0.6, stay: 0.4, sure: settings.sure))
  }
}
