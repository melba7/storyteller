// LOFI-FORK: the text model inside the ad reader (see FORK.md and AdReader.swift). Foundation only;
// the sums are in AdNetMath.swift.

/// The part of the reader that knows English. It gives every word piece of a window a row of numbers
/// that depends on all the other pieces of the window. It is ELECTRA small, a text model that had
/// read a great deal of English before the Mac taught it what ads are.
struct AdReaderEncoder: Sendable {
  struct Shape: Decodable, Equatable, Sendable {
    /// Numbers for each piece: in the table of pieces, inside the model, and in the net each layer
    /// ends with.
    var word: Int
    var hidden: Int
    var inner: Int
    var heads: Int
    var layers: Int
    /// The longest window in pieces.
    var window: Int
  }

  private let file: AdNetFile
  let shape: Shape
  /// Added to a spread before it is a divisor, as in the text model.
  private static let least: Float = 1e-12

  /// Nil when a table is missing or has not the size it needs. `pieces` is how many there are.
  init?(file: AdNetFile, shape s: Shape, pieces: Int) {
    guard (1...48).contains(s.layers), (1...64).contains(s.heads), s.hidden > 0, s.hidden % s.heads == 0,
      (16...4096).contains(s.window), file.has("pieces", pieces, s.word), file.has("place", s.window, s.word),
      file.hasNorm("first", s.word), s.word == s.hidden || file.hasLayer("up", s.word, s.hidden),
      (0..<s.layers).allSatisfy({ i in
        ["q", "k", "v", "o"].allSatisfy { file.hasLayer("\(i).\($0)", s.hidden, s.hidden) }
          && file.hasLayer("\(i).f1", s.hidden, s.inner) && file.hasLayer("\(i).f2", s.inner, s.hidden)
          && file.hasNorm("\(i).n1", s.hidden) && file.hasNorm("\(i).n2", s.hidden)
      })
    else { return nil }
    self.file = file
    shape = s
  }

  /// The rows of every piece of each window, `shape.hidden` numbers after `shape.hidden`. The tables
  /// of one layer are unpacked at a time, for all the windows, so the whole model never lies in
  /// memory as plain numbers.
  func rows(of windows: [[Int32]]) -> [[Float]] {
    let s = shape
    let gain = file.matrix("first.gain")
    let shift = file.matrix("first.shift")
    var rows = windows.map { pieces -> [Float] in
      var x = [Float](repeating: 0, count: pieces.count * s.word)
      x.withUnsafeMutableBufferPointer { x in
        for (at, piece) in pieces.enumerated() {
          file.add("pieces", row: Int(piece), to: x.baseAddress! + at * s.word)
          file.add("place", row: at, to: x.baseAddress! + at * s.word)
        }
      }
      AdNetMath.normalize(&x, gain: gain, shift: shift, least: Self.least)
      return x
    }
    if s.word != s.hidden {
      let up = file.matrix("up")
      let add = file.matrix("up.add")
      for w in rows.indices { rows[w] = AdNetMath.layer(rows[w], up, add, inner: s.word) }
    }
    for i in 0..<s.layers {
      let layer = Layer(file, i)
      for w in rows.indices { layer.run(&rows[w], heads: s.heads) }
    }
    return rows
  }

  /// One layer: every piece looks at every other one, then a small net bends each piece by itself.
  private struct Layer {
    private typealias Table = (weights: [Float], add: [Float])
    private let q, k, v, o, f1, f2: Table
    private let n1, n2: (gain: [Float], shift: [Float])

    init(_ file: AdNetFile, _ i: Int) {
      func table(_ name: String) -> Table { (file.matrix("\(i).\(name)"), file.matrix("\(i).\(name).add")) }
      func norm(_ name: String) -> (gain: [Float], shift: [Float]) {
        (file.matrix("\(i).\(name).gain"), file.matrix("\(i).\(name).shift"))
      }
      (q, k, v, o, f1, f2) = (table("q"), table("k"), table("v"), table("o"), table("f1"), table("f2"))
      (n1, n2) = (norm("n1"), norm("n2"))
    }

    func run(_ x: inout [Float], heads: Int) {
      let hidden = q.add.count
      let seen = look(x, hidden: hidden, heads: heads)
      AdNetMath.add(AdNetMath.layer(seen, o.weights, o.add, inner: hidden), to: &x)
      AdNetMath.normalize(&x, gain: n1.gain, shift: n1.shift, least: AdReaderEncoder.least)
      var inner = AdNetMath.layer(x, f1.weights, f1.add, inner: hidden)
      AdNetMath.bend(&inner)
      AdNetMath.add(AdNetMath.layer(inner, f2.weights, f2.add, inner: f1.add.count), to: &x)
      AdNetMath.normalize(&x, gain: n2.gain, shift: n2.shift, least: AdReaderEncoder.least)
    }

    /// What each piece takes from the others: every head asks with its own part of the numbers, and
    /// the shares it gives the pieces add up to 1.
    private func look(_ x: [Float], hidden: Int, heads: Int) -> [Float] {
      let count = x.count / hidden
      let each = hidden / heads
      let asked = AdNetMath.layer(x, q.weights, q.add, inner: hidden)
      let keys = AdNetMath.layer(x, k.weights, k.add, inner: hidden)
      let values = AdNetMath.layer(x, v.weights, v.add, inner: hidden)
      let scale = 1 / Float(each).squareRoot()
      var result = [Float](repeating: 0, count: x.count)
      for head in 0..<heads {
        let one = AdNetMath.part(asked, rows: count, from: head * each, width: each, times: scale)
        let other = AdNetMath.turned(
          AdNetMath.part(keys, rows: count, from: head * each, width: each), rows: count)
        var shares = AdNetMath.product(one, other, rows: count, inner: each, columns: count)
        AdNetMath.shares(&shares, columns: count)
        let part = AdNetMath.part(values, rows: count, from: head * each, width: each)
        let taken = AdNetMath.product(shares, part, rows: count, inner: count, columns: each)
        AdNetMath.put(taken, into: &result, rows: count, from: head * each, width: each)
      }
      return result
    }
  }
}
