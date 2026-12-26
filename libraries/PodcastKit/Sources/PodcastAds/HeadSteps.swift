// LOFI-FORK: the steps of a stream's head scan (see FORK.md).
//
// The scan grows its copy of the file step by step (15, 30, 60 seconds and so on). When a
// remembered ad opens at the end of the transcript, the next step ends where that ad should end
// plus a little, so the whole ad is in the next transcript. When an ad is still open where the last
// step ends, the scan goes on. Foundation only.
import Foundation

public struct HeadSteps: Equatable, Sendable {
  /// How much further (seconds) each step goes that is made because an ad is still open, and the
  /// end of the scan in any case. A player that jumps over a long row of ads at an episode's start
  /// is there after some seconds, long before the whole file is looked at.
  static let further = 30.0
  static let furthest = 360.0

  private let steps: [Double]
  private var index = 0
  /// A step made by a jump replaces the plain one for now; the plain steps go on after it.
  private var current: Double?
  private var asked: Double?

  public init(steps: [Double] = AdHeadRules.steps) { self.steps = steps }

  /// The seconds of audio the step now at hand ends at, or nil when the scan is over.
  public var target: Double? { current ?? (index < steps.count ? steps[index] : nil) }

  /// Asks for the next step to end at `seconds` instead of at its own place. Only a place further
  /// than `reached` counts, and never one past the last step. Of several asks the furthest wins.
  public mutating func jump(to seconds: Double, reached: Double) {
    guard let last = steps.last, min(seconds, last) > reached + 1 else { return }
    asked = max(asked ?? 0, min(seconds, last))
  }

  /// The step at hand is over: on to the next one, which is the jump when one was asked for. After
  /// the last one the scan goes on only when an ad is still open where it ended (`openAt`, the
  /// seconds it reached).
  public mutating func advance(openAt reached: Double? = nil) {
    if let place = asked {
      asked = nil
      current = place
      index = steps.firstIndex { $0 > place } ?? steps.count
    } else if current != nil {
      current = nil
    } else if index < steps.count {
      index += 1
    }
    if target == nil, let reached, reached + 1 < Self.furthest {
      current = min(reached + Self.further, Self.furthest)
    }
  }

  /// Whether one of the ads a look found is still open where that look ends, after `reached`
  /// seconds: it ends in the last 10 seconds of it, where there may be music between two ads.
  public static func isOpen(_ ads: [FoundAd], at reached: Double) -> Bool {
    ads.contains { $0.end > reached - 10 }
  }
}
