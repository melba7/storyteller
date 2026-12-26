// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The main colour of a cover, as Apple Podcasts takes it for a show's page (measured, see
// docs/POLISH-DESIGN.md, section 3). An average (ArtworkColor.swift) mixes a blue ground and red
// letters to a grey violet that is nowhere in the picture. Here the hue that covers the most wins.
// JavaScript makes the page, the card and the player from it (apple-look/coverPalette.ts).

import CoreGraphics
import Foundation
import ImageIO

enum CoverMainColor {
  /// The cover is looked at this small, whatever its shape.
  private static let side = 48
  /// A spot with less chroma counts as grey.
  private static let coloured = 0.035
  /// With less colour than this share of the picture, the cover has none.
  private static let least = 0.12

  /// Lightness (0 to 1), chroma and hue (0 to 360) in OKLCH. The chroma is 0 for a cover without
  /// colour. Then the lightness of the cover's edge, which says whether it can be told from the page
  /// it lies on. Nil when the picture can't be read.
  static func measure(_ url: URL) async -> [Double]? {
    let picture: Data?
    if url.isFileURL {
      picture = try? Data(contentsOf: url)
    } else {
      picture = await ArtworkLoader.data(url)
    }
    guard let picture, let spots = pixels(picture) else { return nil }
    return strongest(spots)
  }

  private struct Spot {
    let lightness, a, b, hue: Double
    /// The edge of a cover is its ground, so it counts twice.
    let edge: Bool
    let coloured: Bool

    var weight: Double { edge ? 2 : 1 }
  }

  /// The picture in 48 x 48 spots of red, green, blue and one unused byte. iOS reads only as much of
  /// a large file as that needs.
  private static func pixels(_ data: Data) -> [UInt8]? {
    let small: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: side * 4,
    ]
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
      let image = CGImageSourceCreateThumbnailAtIndex(source, 0, small as CFDictionary),
      let space = CGColorSpace(name: CGColorSpace.sRGB)
    else { return nil }
    var pixels = [UInt8](repeating: 0, count: side * side * 4)
    let drawn = pixels.withUnsafeMutableBytes { bytes -> Bool in
      guard
        let context = CGContext(
          data: bytes.baseAddress, width: side, height: side, bitsPerComponent: 8,
          bytesPerRow: side * 4, space: space,
          bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
      else { return false }
      context.interpolationQuality = .high
      context.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
      return true
    }
    return drawn ? pixels : nil
  }

  private static func strongest(_ pixels: [UInt8]) -> [Double] {
    let rim = Int(Double(side) * 0.15)
    let inside = rim..<(side - rim)
    var spots: [Spot] = []
    spots.reserveCapacity(side * side)
    for y in 0..<side {
      for x in 0..<side {
        let at = (y * side + x) * 4
        let (lightness, a, b) = oklab(pixels[at], pixels[at + 1], pixels[at + 2])
        let angle = atan2(b, a) * 180 / .pi
        spots.append(
          Spot(
            lightness: lightness, a: a, b: b, hue: angle < 0 ? angle + 360 : angle,
            edge: !inside.contains(x) || !inside.contains(y),
            coloured: (a * a + b * b).squareRoot() > coloured))
      }
    }
    let all = spots.reduce(0) { $0 + $1.weight }
    let bright = spots.filter(\.coloured)
    let edge = median(spots.filter(\.edge), \.lightness)
    guard bright.reduce(0, { $0 + $1.weight }) / all >= least else {
      return [spots.map(\.lightness).sorted()[spots.count / 2], 0, 0, edge]
    }
    // The 30 degrees of hue with the most colour in them.
    var bins = [Double](repeating: 0, count: 36)
    for spot in bright { bins[Int(spot.hue / 10) % 36] += spot.weight }
    let windows = bins.indices.map { bins[$0] + bins[($0 + 35) % 36] + bins[($0 + 1) % 36] }
    let most = windows.indices.max { windows[$0] < windows[$1] } ?? 0
    let centre = (Double(most) + 0.5) * 10
    let near = bright.filter { spot in
      let apart = abs(spot.hue - centre)
      return min(apart, 360 - apart) <= 15
    }
    let a = median(near, \.a)
    let b = median(near, \.b)
    let hue = atan2(b, a) * 180 / .pi
    return [
      median(near, \.lightness), (a * a + b * b).squareRoot(), hue < 0 ? hue + 360 : hue, edge,
    ]
  }

  /// The value that has as much weight below it as above.
  private static func median(_ spots: [Spot], _ value: KeyPath<Spot, Double>) -> Double {
    let sorted = spots.sorted { $0[keyPath: value] < $1[keyPath: value] }
    let half = sorted.reduce(0) { $0 + $1.weight } / 2
    var sum = 0.0
    for spot in sorted {
      sum += spot.weight
      if sum >= half { return spot[keyPath: value] }
    }
    return sorted.last?[keyPath: value] ?? 0
  }

  private static func oklab(_ red: UInt8, _ green: UInt8, _ blue: UInt8) -> (Double, Double, Double)
  {
    func linear(_ value: UInt8) -> Double {
      let unit = Double(value) / 255
      return unit <= 0.04045 ? unit / 12.92 : pow((unit + 0.055) / 1.055, 2.4)
    }
    let (r, g, b) = (linear(red), linear(green), linear(blue))
    let l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    let m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    let s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return (
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    )
  }
}
