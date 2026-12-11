// LOFI-FORK: the small cover kept beside a download (see FORK.md).
import Foundation

/// The size rule for the cover saved with a download.
public enum CoverSize {
  /// The longest side of a saved cover, in pixels.
  public static let longestSide = 600

  /// The size a picture of `width` by `height` pixels is drawn at: the longest side at most
  /// `longestSide`, the shape kept, never larger than the picture itself, and never zero. A
  /// picture with no size (zero, negative or not a number) has none to give: nil.
  public static func scaled(
    width: Double, height: Double, longestSide: Int = CoverSize.longestSide
  ) -> (width: Int, height: Int)? {
    guard width.isFinite, height.isFinite, width >= 1, height >= 1, longestSide >= 1 else {
      return nil
    }
    let longest = max(width, height)
    let factor = min(1, Double(longestSide) / longest)
    return (
      width: max(1, Int((width * factor).rounded())),
      height: max(1, Int((height * factor).rounded()))
    )
  }
}

extension DownloadFile {
  /// The cover's file name, in the episode's folder next to the audio. It is not an audio file:
  /// the audio is always `<sha256>.<ext>`, and the store reads that name from the index.
  public static let coverName = "cover.jpg"
}
