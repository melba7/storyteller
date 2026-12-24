// LOFI-FORK: what the locked phone says when an ad was skipped (see FORK.md). Plain values only.
import Foundation

/// The words and times of the lock screen's line and of the quiet notification that follow a
/// skip. The app itself shows its own note in the player (`skipNoteText` in ads.ts, the same words).
public enum SkipNotice {
  /// How long the second line of the lock screen's card says it.
  public static let lineSeconds = 10.0
  /// How long the notification stays, and how long the Undo of the shortcut counts. Longer than
  /// the note in the app: the listener has to take the phone out first.
  public static let seconds = 60.0
  /// The notification's second line. iOS shows an action's button only on a long press.
  public static let hint = "Touch and hold for Undo"
  /// The button.
  public static let undo = "Undo"

  /// "Skipped ad (1:05)", "Skipped promo (0:21)", "Skipped host plug (0:22)"... `seconds` is the
  /// length of what was skipped; one that is no length is left out.
  public static func title(kind: AdKind, seconds: Double) -> String {
    guard seconds.isFinite, seconds >= 1 else { return words(kind) }
    return "\(words(kind)) (\(clock(seconds)))"
  }

  /// The same for the ad the episode before ended with, while the next one plays: "Skipped last ad
  /// of The Daily (1:05)". A show with no name is left out.
  public static func endTitle(kind: AdKind, seconds: Double, show: String) -> String {
    let name = show.trimmingCharacters(in: .whitespacesAndNewlines)
    let first = kind == .credits ? words(kind) : words(kind).replacingOccurrences(of: "Skipped ", with: "Skipped last ")
    let whole = name.isEmpty ? first : "\(first) of \(name)"
    guard seconds.isFinite, seconds >= 1 else { return whole }
    return "\(whole) (\(clock(seconds)))"
  }

  private static func words(_ kind: AdKind) -> String {
    switch kind {
    case .ad: return "Skipped ad"
    case .promo: return "Skipped promo"
    case .ownPlug: return "Skipped host plug"
    case .credits: return "Skipped credits"
    }
  }

  /// "0:25", "1:05", or "1:02:05" from one hour on, as the app's `formatClock`.
  private static func clock(_ seconds: Double) -> String {
    let whole = Int(min(seconds, 360_000))
    let (hours, minutes, rest) = (whole / 3600, whole % 3600 / 60, whole % 60)
    let two = { (value: Int) in value < 10 ? "0\(value)" : "\(value)" }
    return hours > 0 ? "\(hours):\(two(minutes)):\(two(rest))" : "\(minutes):\(two(rest))"
  }
}
