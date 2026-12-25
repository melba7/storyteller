// LOFI-FORK: the ad reader: a small language model that reads the transcript (see FORK.md).
// Foundation only; the sums are in AdNetMath.swift.
import Foundation

/// The second finder of ads the Mac teaches, which has a say beside the ad net (`AdNet.reader`). The
/// net knows the words of the ads that come again and again. The reader understands English a
/// little, so it also sees that something is being sold in words it has never met: it starts from a
/// small text model (AdReaderEncoder.swift) and was taught for some hours to say of every line of a
/// transcript whether it belongs to an ad (`teach_reader.py`). Then the same light net as the ad net's
/// looks from each line to those some minutes around it.
///
/// It runs on the phone's processor, a few seconds for an hour of talk, so it also works with the
/// screen locked, and needs no network and none of Apple's models.
public final class AdReader: @unchecked Sendable {
  /// Where the Mac puts the file.
  public static let fileName = "ad-reader.bin"

  /// What the head of the file says about this reader, beside the shape of its text model.
  private struct Head: Decodable {
    var version: Int
    var sort: String
    /// Numbers for each of a line's own words (`AdReaderLines.own`), and how many rows there are.
    var own: Int
    var rows: Int
    /// Numbers for each line in the net over the lines, and how far apart the lines are that each
    /// of its steps looks at.
    var line: Int
    var steps: [Int]
    /// The numbers it is told about how a line's words stand in the episodes heard before
    /// (`SaidBefore.facts`). A reader that was not taught with them says nothing.
    var said: Int?
    /// How much the reader's scores count beside the net's, from 0 to 1, and how the scores of both
    /// together become ads.
    var share: Double
    var spans: AdNetSpans.Settings
  }

  private let file: AdNetFile
  private let head: Head
  private let words: AdReaderWords
  private let encoder: AdReaderEncoder

  /// What was read of the last windows, by their pieces, so a transcript that grows is not read
  /// again from its start each time. Guarded by the lock, which is never held while reading: the
  /// start of a stream must not wait for a long episode.
  private let lock = NSLock()
  private var kept: [[Int32]: [Float]] = [:]
  private var order: [[Int32]] = []
  private var readCount = 0
  /// How many windows are kept. More only for a tool that asks for the same episodes many times;
  /// to be set before the first one is read.
  var mostKept = 500
  /// This many windows go through the text model together.
  private static let together = 8

  /// Reads a file. Nil when it cannot be trusted.
  public init?(data: Data) {
    guard let file = AdNetFile(data: data),
      let head = try? JSONDecoder().decode(Head.self, from: file.head), head.version == 1,
      head.sort == "pieces", let shape = try? JSONDecoder().decode(AdReaderEncoder.Shape.self, from: file.head),
      head.spans.isUsable, (0...1).contains(head.share), AdNetSteps.areUsable(head.steps),
      head.said == nil || head.said == SaidBefore.facts
    else { return nil }
    let list = file.text("list")
    guard let words = AdReaderWords(list: list),
      let encoder = AdReaderEncoder(file: file, shape: shape, pieces: list.count),
      file.has("own", head.rows, head.own), file.has("says", head.rows, AdNetLines.outputs),
      AdNetSteps.isWhole(
        file, inputs: 2 * shape.hidden + AdReaderLines.facts + (head.said ?? 0) + head.own, line: head.line,
        steps: head.steps)
    else { return nil }
    self.file = file
    self.head = head
    self.words = words
    self.encoder = encoder
  }

  /// Loads the file at `url`, or nil when there is none or it cannot be trusted.
  public static func load(from url: URL) -> AdReader? {
    guard let data = try? Data(contentsOf: url, options: .mappedIfSafe) else { return nil }
    return AdReader(data: data)
  }

  /// How much its scores count beside the net's, and how the scores of both become ads.
  var share: Double { head.share }
  var spans: AdNetSpans.Settings { head.spans }
  /// Whether it is told how a line's words stand in the episodes heard before.
  var isTold: Bool { (head.said ?? 0) > 0 }
  /// How many windows were read so far. For the tests.
  var windowsRead: Int { lock.withLock { readCount } }

  /// The seven scores (`AdNetLines.outputs`) of each line, or nil when the task it runs in was
  /// cancelled. `name` is the show's name when it is known, `duration` the length of the whole
  /// episode, and `said` gives what is known of the lines from the episodes heard before.
  func scores(
    lines: [NumberedLine], name: String?, duration: Double?,
    said: ([String]) -> [Float] = { SaidBefore().facts(of: $0, show: nil) }
  ) -> [[Float]]? {
    guard !lines.isEmpty else { return [] }
    let pieces = lines.map { Array(words.pieces(of: $0.text).prefix(AdReaderLines.mostPieces)) }
    let title = Array(words.pieces(of: name ?? "").prefix(AdReaderLines.mostOfName))
    let size = encoder.shape.window
    let windows = AdReaderLines.allWindows(pieces, name: title, size: size, words: words)
    guard let read = read(windows) else { return nil }
    let places = AdReaderLines.places(of: windows, lines: lines.count, size: size)
    let facts = AdReaderLines.facts(lines, pieces: pieces.map(\.count), duration: duration)
    let known = head.said ?? 0
    let before = known > 0 ? said(lines.map(\.text)) : []
    let text = 2 * encoder.shape.hidden
    let outputs = AdNetLines.outputs
    var x: [Float] = []
    x.reserveCapacity(lines.count * (text + AdReaderLines.facts + known + head.own))
    var says = [Float](repeating: 0, count: lines.count * outputs)
    for i in lines.indices {
      let (window, line) = places[i]
      x += read[window][(line * text)..<((line + 1) * text)]
      x += facts[(i * AdReaderLines.facts)..<((i + 1) * AdReaderLines.facts)]
      x += before[(i * known)..<((i + 1) * known)]
      var own = [Float](repeating: 0, count: head.own)
      let rows = AdReaderLines.own(pieces[i], rows: head.rows)
      own.withUnsafeMutableBufferPointer { own in
        says.withUnsafeMutableBufferPointer { says in
          for row in rows {
            file.add("own", row: row, to: own.baseAddress!)
            file.add("says", row: row, to: says.baseAddress! + i * outputs)
          }
        }
      }
      let scale = 1 / Float(rows.count + 1).squareRoot()
      x += own.map { $0 * scale }
    }
    var out = AdNetSteps.run(file, x, line: head.line, steps: head.steps)
    AdNetMath.add(says, to: &out)
    return lines.indices.map { Array(out[($0 * outputs)..<(($0 + 1) * outputs)]) }
  }

  /// What the text model makes of each line of each window: the row of its closing mark, and the
  /// mean of the rows of its own pieces.
  private func read(_ windows: [AdReaderLines.Window]) -> [[Float]]? {
    var result = lock.withLock { windows.map { kept[$0.pieces] } }
    let missing = windows.indices.filter { result[$0] == nil }
    for from in stride(from: 0, to: missing.count, by: Self.together) {
      guard !Task.isCancelled else { return nil }
      let group = missing[from..<min(from + Self.together, missing.count)]
      for (at, rows) in zip(group, encoder.rows(of: group.map { windows[$0].pieces })) {
        let lines = Self.lines(of: windows[at], rows: rows, width: encoder.shape.hidden)
        result[at] = lines
        lock.withLock {
          readCount += 1
          if kept.updateValue(lines, forKey: windows[at].pieces) == nil { order.append(windows[at].pieces) }
          if order.count > mostKept { kept[order.removeFirst()] = nil }
        }
      }
    }
    return result.compactMap { $0 }
  }

  private static func lines(of window: AdReaderLines.Window, rows: [Float], width: Int) -> [Float] {
    var result: [Float] = []
    result.reserveCapacity(window.lines.count * 2 * width)
    for line in window.lines {
      let mark = line.upperBound * width
      result += rows[mark..<(mark + width)]
      var mean = [Float](repeating: 0, count: width)
      for piece in line {
        for k in 0..<width { mean[k] += rows[piece * width + k] }
      }
      let share = 1 / Float(max(line.count, 1))
      result += mean.map { $0 * share }
    }
    return result
  }
}
