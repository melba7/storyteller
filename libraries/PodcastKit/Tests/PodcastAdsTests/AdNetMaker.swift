import Foundation

@testable import PodcastAds

/// Makes small ad nets whose words speak for themselves: every other number in the file is zero, so
/// a line's scores are the sum of what its words say and what every line starts with.
enum AdNetMaker {
  /// `says` holds the seven scores a word adds, `start` those of every line: plain talk unless a
  /// word says otherwise.
  static func data(
    says: [String: [Float]], start: [Float] = [4, 0, 0, 0, 0, 0, 0], shows: [String] = ["f1"]
  ) -> Data {
    let words = says.map { (hash: AdNetLines.hash("u:" + $0.key), says: $0.value) }
      .sorted { $0.hash < $1.hash }
    var body = Data()
    var tables: [[String: Any]] = []
    func put(_ name: String, _ kind: String, rows: Int, columns: Int, _ bytes: Data) {
      tables.append(["name": name, "kind": kind, "rows": rows, "columns": columns, "at": body.count])
      body.append(bytes)
    }
    func numbers(_ name: String, _ rows: [[Float]]) {
      var bytes = Data()
      let scales = rows.map { max($0.map(abs).max() ?? 0, 1e-6) / 127 }
      for scale in scales { withUnsafeBytes(of: scale.bitPattern.littleEndian) { bytes.append(contentsOf: $0) } }
      for (row, scale) in zip(rows, scales) {
        bytes.append(contentsOf: row.map { UInt8(bitPattern: Int8(($0 / scale).rounded())) })
      }
      put(name, "i8", rows: rows.count, columns: rows[0].count, bytes)
    }
    func nothing(_ name: String, _ rows: Int, _ columns: Int) {
      numbers(name, [[Float]](repeating: [Float](repeating: 0, count: columns), count: rows))
    }
    var list = Data()
    for word in words { withUnsafeBytes(of: word.hash.littleEndian) { list.append(contentsOf: $0) } }
    put("list", "u32", rows: words.count, columns: 1, list)
    nothing("words", words.count, 1)
    numbers("says", words.map(\.says))
    nothing("shows", shows.count + 1, 1)
    nothing("around", 5 * 7, 7)
    nothing("around.add", 1, 7)
    nothing("lift", 1 + 1 + AdNetLines.facts, 2)
    nothing("lift.add", 1, 2)
    nothing("last.gain", 1, 2)
    nothing("last.shift", 1, 2)
    nothing("out", 2, 7)
    numbers("out.add", [start])
    let head: [String: Any] = [
      "version": 1, "sort": "words", "word": 1, "show": 1, "line": 2, "steps": [Int](), "shows": shows,
      "spans": ["bias": 0, "enter": 0, "leave": 2, "edge": 1, "sure": 0.85], "tables": tables,
    ]
    let text = try! JSONSerialization.data(withJSONObject: head, options: [.sortedKeys])
    var file = AdNetFile.magic
    withUnsafeBytes(of: UInt32(text.count).littleEndian) { file.append(contentsOf: $0) }
    return file + text + body
  }

  /// "mattress" is surely a sponsor's word, "maybe" gives a line a chance of about a half.
  static var net: AdNet {
    AdNet(
      data: data(says: ["mattress": [-4, 6, 0, 0, 0, 0, 0], "maybe": [-2, 1.9, 0, 0, 0, 0, 0]]))!
  }
}
