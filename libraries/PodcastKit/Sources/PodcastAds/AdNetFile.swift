// LOFI-FORK: the file of a net the Mac taught (see FORK.md, AdNet.swift and AdReader.swift).
// Foundation only.
import Foundation

/// A net's numbers as the Mac writes them (`teach_net_file.py`): the eight signs "ADNET 1" and a line
/// end, the length of a JSON head as four bytes (little endian), the head, and then the numbers.
/// The head tells what the net is made of, and where each of its tables lies.
///
/// The big tables are kept as whole numbers from -127 to 127 with one scale for each row, which is
/// a quarter of their size as plain numbers; the others are half-precision numbers. Nothing in the
/// file is trusted before it is checked: one that is cut short or does not fit its head is refused.
/// The numbers stay in the file (mapped, not read) until they are asked for.
struct AdNetFile: Sendable {
  static let magic = Data("ADNET 1\n".utf8)
  /// No file the Mac makes comes near this.
  static let maxBytes = 100_000_000

  /// One table of the file.
  private struct Entry: Decodable {
    var name: String
    var rows: Int
    var columns: Int
    /// "i8" (a scale for each row as four bytes, then the whole numbers), "f16", "u32" (whole
    /// numbers of four bytes) or "text" (one row of letters).
    var kind: String
    /// Where it starts, counted from the end of the head.
    var at: Int

    /// How many bytes it takes, or nil when the kind is not known.
    var bytes: Int? {
      switch kind {
      case "i8": return rows * (4 + columns)
      case "f16": return rows * columns * 2
      case "u32": return rows * columns * 4
      case "text": return rows * columns
      default: return nil
      }
    }
  }

  private struct Tables: Decodable { var tables: [Entry] }

  /// The head as it stands in the file, for the net to read its own part of.
  let head: Data
  private let data: Data
  private let body: Int
  private let entries: [String: Entry]

  init?(data: Data) {
    let start = Self.magic.count + 4
    guard data.count > start, data.count <= Self.maxBytes, data.prefix(Self.magic.count) == Self.magic
    else { return nil }
    let data = data.startIndex == 0 ? data : Data(data)
    let length = data.withUnsafeBytes {
      Int(UInt32(littleEndian: $0.loadUnaligned(fromByteOffset: Self.magic.count, as: UInt32.self)))
    }
    guard length > 0, length <= 1_000_000, start + length <= data.count else { return nil }
    head = data.subdata(in: start..<(start + length))
    guard let listed = try? JSONDecoder().decode(Tables.self, from: head) else { return nil }
    let room = data.count - start - length
    var table: [String: Entry] = [:]
    for entry in listed.tables {
      guard (1...4_194_304).contains(entry.rows), (1...5_000_000).contains(entry.columns), entry.at >= 0,
        entry.rows <= Self.maxBytes / entry.columns, let bytes = entry.bytes, bytes <= room,
        entry.at <= room - bytes
      else { return nil }
      table[entry.name] = entry
    }
    entries = table
    body = start + length
    self.data = data
  }

  /// Whether the table `name` is there with this size, as numbers.
  func has(_ name: String, _ rows: Int, _ columns: Int) -> Bool {
    entries[name].map { $0.rows == rows && $0.columns == columns && ($0.kind == "i8" || $0.kind == "f16") }
      ?? false
  }

  /// Whether a layer is there: a table and what it adds.
  func hasLayer(_ name: String, _ rows: Int, _ columns: Int) -> Bool {
    has(name, rows, columns) && has(name + ".add", 1, columns)
  }

  /// Whether the two rows of a norm are there.
  func hasNorm(_ name: String, _ columns: Int) -> Bool {
    has(name + ".gain", 1, columns) && has(name + ".shift", 1, columns)
  }

  // MARK: Reading the numbers

  /// The whole table `name` as plain numbers, row after row. Empty when it is not there.
  func matrix(_ name: String) -> [Float] {
    guard let entry = entries[name] else { return [] }
    var result = [Float](repeating: 0, count: entry.rows * entry.columns)
    result.withUnsafeMutableBufferPointer { out in
      for row in 0..<entry.rows { add(entry, row: row, to: out.baseAddress! + row * entry.columns) }
    }
    return result
  }

  /// Adds row `row` of the table `name` to `out`.
  func add(_ name: String, row: Int, to out: UnsafeMutablePointer<Float>) {
    guard let entry = entries[name], (0..<entry.rows).contains(row) else { return }
    add(entry, row: row, to: out)
  }

  private func add(_ entry: Entry, row: Int, to out: UnsafeMutablePointer<Float>) {
    data.withUnsafeBytes { raw in
      let base = body + entry.at
      let n = entry.columns
      if entry.kind == "i8" {
        let scale = Float(
          bitPattern: UInt32(littleEndian: raw.loadUnaligned(fromByteOffset: base + 4 * row, as: UInt32.self)))
        let from = (raw.baseAddress! + base + 4 * entry.rows + row * n).assumingMemoryBound(to: Int8.self)
        for k in 0..<n { out[k] += Float(from[k]) * scale }
      } else if entry.kind == "f16" {
        for k in 0..<n {
          out[k] += Self.half(
            UInt16(littleEndian: raw.loadUnaligned(fromByteOffset: base + 2 * (row * n + k), as: UInt16.self)))
        }
      }
    }
  }

  /// The whole numbers of the table `name`. Empty when it is not there or is of another kind.
  func numbers(_ name: String) -> [UInt32] {
    guard let entry = entries[name], entry.kind == "u32" else { return [] }
    return data.withUnsafeBytes { raw in
      (0..<(entry.rows * entry.columns)).map {
        UInt32(littleEndian: raw.loadUnaligned(fromByteOffset: body + entry.at + 4 * $0, as: UInt32.self))
      }
    }
  }

  /// The lines of the text `name`. Empty when it is not there or is of another kind.
  func text(_ name: String) -> [Substring] {
    guard let entry = entries[name], entry.kind == "text", let bytes = entry.bytes else { return [] }
    return String(decoding: data[(body + entry.at)..<(body + entry.at + bytes)], as: UTF8.self)
      .split(separator: "\n", omittingEmptySubsequences: false)
  }

  /// A half-precision number. (`Float16` is not there on every Mac the package builds for.)
  static func half(_ bits: UInt16) -> Float {
    let sign: Float = bits & 0x8000 == 0 ? 1 : -1
    let power = Int(bits >> 10) & 0x1F
    let rest = Float(bits & 0x3FF)
    switch power {
    case 0: return sign * rest / 16_777_216
    case 31: return rest == 0 ? sign * .infinity : .nan
    default: return sign * Float(sign: .plus, exponent: power - 15, significand: 1 + rest / 1024)
    }
  }
}
