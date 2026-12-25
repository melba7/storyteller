// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// One SF Symbol as a UIImageView. The app has some hundred of them on a page, in every row of a list,
// and a SwiftUI host for each of them made the lists slow to draw.

import ExpoModulesCore
import UIKit

final class SymbolView: ExpoView {
  private let picture = UIImageView()
  private var name = ""
  private var points: CGFloat = 17
  private var weight = UIImage.SymbolWeight.regular
  /// Whether another symbol grows in while the old one shrinks away (play and pause).
  private var moves = false
  /// What is drawn now, so a colour alone does not make the picture anew.
  private var shown = ""

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    isUserInteractionEnabled = false
    isAccessibilityElement = false
    picture.contentMode = .center
    addSubview(picture)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    picture.frame = bounds
  }

  func setName(_ name: String) { self.name = name }
  func setPoints(_ points: Double) { self.points = CGFloat(points) }
  func setWeight(_ weight: String) { self.weight = Self.weight(weight) }
  func setMoves(_ moves: Bool) { self.moves = moves }
  func setTint(_ color: UIColor?) { picture.tintColor = color ?? .label }

  /// Called once after the properties have changed.
  func draw() {
    let key = "\(name) \(points) \(weight.rawValue)"
    guard key != shown else { return }
    let first = shown.isEmpty
    shown = key
    guard let image = Self.image(name, points, weight) else {
      picture.image = nil
      return
    }
    if moves, !first, window != nil, !UIAccessibility.isReduceMotionEnabled,
      #available(iOS 17.0, *)
    {
      picture.setSymbolImage(image, contentTransition: .replace.downUp)
    } else {
      picture.image = image
    }
  }

  /// The symbol in this size and weight, or nil for a name iOS does not know. JavaScript asks for its
  /// size from its own thread.
  nonisolated static func image(
    _ name: String, _ points: CGFloat, _ weight: UIImage.SymbolWeight
  ) -> UIImage? {
    UIImage(
      systemName: name,
      withConfiguration: UIImage.SymbolConfiguration(pointSize: points, weight: weight))
  }

  nonisolated static func weight(_ name: String) -> UIImage.SymbolWeight {
    switch name {
    case "light": return .light
    case "medium": return .medium
    case "semibold": return .semibold
    case "bold": return .bold
    case "heavy": return .heavy
    default: return .regular
    }
  }
}
