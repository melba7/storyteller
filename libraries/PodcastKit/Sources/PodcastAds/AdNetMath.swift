// LOFI-FORK: the sums of the ad net and the ad reader (see FORK.md, AdNet.swift and AdReader.swift).
//
// On Apple's systems Accelerate does them; elsewhere (the tests and the scorecard on Linux) plain
// loops give the same numbers, only slower.
import Foundation

#if canImport(Accelerate)
  import Accelerate
#endif

enum AdNetMath {
  /// `a` (rows x inner) times `b` (inner x columns), row after row.
  static func product(_ a: [Float], _ b: [Float], rows: Int, inner: Int, columns: Int) -> [Float] {
    var c = [Float](repeating: 0, count: rows * columns)
    guard rows > 0, inner > 0, columns > 0 else { return c }
    a.withUnsafeBufferPointer { a in
      b.withUnsafeBufferPointer { b in
        c.withUnsafeMutableBufferPointer { c in
          #if canImport(Accelerate)
            vDSP_mmul(
              a.baseAddress!, 1, b.baseAddress!, 1, c.baseAddress!, 1, vDSP_Length(rows),
              vDSP_Length(columns), vDSP_Length(inner))
          #else
            for r in 0..<rows {
              let out = c.baseAddress! + r * columns
              for k in 0..<inner {
                let x = a[r * inner + k]
                let line = b.baseAddress! + k * columns
                for j in 0..<columns { out[j] += x * line[j] }
              }
            }
          #endif
        }
      }
    }
    return c
  }

  /// `x` (rows of `inner` numbers) through a layer: times `weights`, plus `add` in every row.
  static func layer(_ x: [Float], _ weights: [Float], _ add: [Float], inner: Int) -> [Float] {
    let rows = x.count / inner
    var y = product(x, weights, rows: rows, inner: inner, columns: add.count)
    y.withUnsafeMutableBufferPointer { y in
      for r in 0..<rows {
        for k in 0..<add.count { y[r * add.count + k] += add[k] }
      }
    }
    return y
  }

  /// Adds each number of `more` to the one at its place in `x`.
  static func add(_ more: [Float], to x: inout [Float]) {
    x.withUnsafeMutableBufferPointer { x in
      more.withUnsafeBufferPointer { more in
        for k in 0..<x.count { x[k] += more[k] }
      }
    }
  }

  /// The columns `from..<(from + width)` of `x`, each number times `times`.
  static func part(_ x: [Float], rows: Int, from: Int, width: Int, times: Float = 1) -> [Float] {
    let columns = x.count / rows
    var result = [Float](repeating: 0, count: rows * width)
    x.withUnsafeBufferPointer { x in
      result.withUnsafeMutableBufferPointer { result in
        for r in 0..<rows {
          for k in 0..<width { result[r * width + k] = x[r * columns + from + k] * times }
        }
      }
    }
    return result
  }

  /// Puts the rows of `part` into the columns `from..<(from + width)` of `x`.
  static func put(_ part: [Float], into x: inout [Float], rows: Int, from: Int, width: Int) {
    let columns = x.count / rows
    x.withUnsafeMutableBufferPointer { x in
      part.withUnsafeBufferPointer { part in
        for r in 0..<rows {
          for k in 0..<width { x[r * columns + from + k] = part[r * width + k] }
        }
      }
    }
  }

  /// `x` with its rows as columns.
  static func turned(_ x: [Float], rows: Int) -> [Float] {
    let columns = x.count / rows
    var result = [Float](repeating: 0, count: x.count)
    x.withUnsafeBufferPointer { x in
      result.withUnsafeMutableBufferPointer { result in
        for r in 0..<rows {
          for k in 0..<columns { result[k * rows + r] = x[r * columns + k] }
        }
      }
    }
    return result
  }

  /// Each row (of `columns` numbers) with the rows that lie `places` away from it set side by side.
  /// Beyond the first and the last row is nothing.
  static func beside(_ x: [Float], places: [Int], columns: Int) -> [Float] {
    let rows = x.count / columns
    var result = [Float](repeating: 0, count: places.count * x.count)
    x.withUnsafeBufferPointer { x in
      result.withUnsafeMutableBufferPointer { result in
        for r in 0..<rows {
          for (side, place) in places.enumerated() where (0..<rows).contains(r + place) {
            let to = result.baseAddress! + (places.count * r + side) * columns
            to.update(from: x.baseAddress! + (r + place) * columns, count: columns)
          }
        }
      }
    }
    return result
  }

  /// Every row brought to mean 0 and spread 1, then times `gain` plus `shift`.
  static func normalize(_ x: inout [Float], gain: [Float], shift: [Float], least: Float) {
    let n = gain.count
    x.withUnsafeMutableBufferPointer { x in
      for r in 0..<(x.count / n) {
        let row = x.baseAddress! + r * n
        var sum: Float = 0
        for k in 0..<n { sum += row[k] }
        let mean = sum / Float(n)
        var spread: Float = 0
        for k in 0..<n { spread += (row[k] - mean) * (row[k] - mean) }
        let scale = 1 / (spread / Float(n) + least).squareRoot()
        for k in 0..<n { row[k] = (row[k] - mean) * scale * gain[k] + shift[k] }
      }
    }
  }

  /// The bend between two layers: `x / 2 * (1 + tanh(sqrt(2 / pi) * (x + 0.044715 * x^3)))`.
  static func bend(_ x: inout [Float]) {
    let factor = Float((2 / Double.pi).squareRoot())
    var inside = x
    for i in inside.indices { inside[i] = factor * (x[i] + 0.044715 * x[i] * x[i] * x[i]) }
    #if canImport(Accelerate)
      var count = Int32(inside.count)
      var bent = [Float](repeating: 0, count: inside.count)
      vvtanhf(&bent, inside, &count)
      inside = bent
    #else
      for i in inside.indices { inside[i] = tanh(inside[i]) }
    #endif
    for i in x.indices { x[i] = 0.5 * x[i] * (1 + inside[i]) }
  }

  /// Every row of `columns` numbers turned into shares that add up to 1.
  static func shares(_ x: inout [Float], columns: Int) {
    let rows = x.count / columns
    x.withUnsafeMutableBufferPointer { x in
      for r in 0..<rows {
        let row = x.baseAddress! + r * columns
        var top = row[0]
        for k in 1..<columns where row[k] > top { top = row[k] }
        for k in 0..<columns { row[k] -= top }
      }
    }
    #if canImport(Accelerate)
      var count = Int32(x.count)
      var powers = [Float](repeating: 0, count: x.count)
      vvexpf(&powers, x, &count)
      x = powers
    #else
      for i in x.indices { x[i] = exp(x[i]) }
    #endif
    x.withUnsafeMutableBufferPointer { x in
      for r in 0..<rows {
        let row = x.baseAddress! + r * columns
        var sum: Float = 0
        for k in 0..<columns { sum += row[k] }
        for k in 0..<columns { row[k] /= sum }
      }
    }
  }
}
