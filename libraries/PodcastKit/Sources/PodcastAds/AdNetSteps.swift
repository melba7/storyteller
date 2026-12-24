// LOFI-FORK: the light net over the lines (see FORK.md, AdNet.swift and AdReader.swift).
// Foundation only.

/// The last part of both nets: the numbers of each line are brought to one width, then each step
/// looks at three lines that lie some way apart and adds what it makes of them, and at the end the
/// seven scores come out. So a line is judged by what is said some minutes before and after it.
enum AdNetSteps {
  static func areUsable(_ steps: [Int]) -> Bool {
    steps.count <= 16 && steps.allSatisfy { (1...256).contains($0) }
  }

  /// Whether every table of it is in the file with the size it needs.
  static func isWhole(_ file: AdNetFile, inputs: Int, line: Int, steps: [Int]) -> Bool {
    file.hasLayer("lift", inputs, line) && file.hasNorm("last", line)
      && file.hasLayer("out", line, AdNetLines.outputs)
      && steps.indices.allSatisfy {
        file.hasNorm("step\($0)", line) && file.hasLayer("step\($0).near", 3 * line, line)
          && file.hasLayer("step\($0).mix", line, line)
      }
  }

  /// The scores of every line, `AdNetLines.outputs` after `AdNetLines.outputs`.
  static func run(_ file: AdNetFile, _ rows: [Float], line: Int, steps: [Int]) -> [Float] {
    func layer(_ name: String, _ x: [Float], inner: Int) -> [Float] {
      AdNetMath.layer(x, file.matrix(name), file.matrix(name + ".add"), inner: inner)
    }
    func norm(_ name: String, _ x: inout [Float]) {
      AdNetMath.normalize(
        &x, gain: file.matrix(name + ".gain"), shift: file.matrix(name + ".shift"), least: 1e-5)
    }
    let weights = file.matrix("lift")
    let add = file.matrix("lift.add")
    var x = AdNetMath.layer(rows, weights, add, inner: weights.count / add.count)
    for (i, step) in steps.enumerated() {
      var y = x
      norm("step\(i)", &y)
      var near = layer(
        "step\(i).near", AdNetMath.beside(y, places: [-step, 0, step], columns: line), inner: 3 * line)
      AdNetMath.bend(&near)
      let more = layer("step\(i).mix", near, inner: line)
      for k in x.indices { x[k] += more[k] }
    }
    norm("last", &x)
    return layer("out", x, inner: line)
  }
}
