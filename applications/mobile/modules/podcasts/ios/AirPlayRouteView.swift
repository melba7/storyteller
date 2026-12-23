// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The system's AirPlay button as a view for the player screen. Tapping it opens iOS's own list
// of speakers and headphones; the choice moves the podcast's sound there with no code of ours.

import AVKit
import ExpoModulesCore
import UIKit

final class AirPlayRouteView: ExpoView {
  private let picker = AVRoutePickerView()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    picker.backgroundColor = .clear
    // The player's background is dark, so the button is white.
    picker.tintColor = .white
    picker.activeTintColor = .white
    picker.prioritizesVideoDevices = false
    addSubview(picker)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    // The glyph keeps its 28 pt size, centred in a view that can be larger (44 pt to tap).
    let side = min(Self.glyph, bounds.width, bounds.height)
    picker.frame = CGRect(
      x: bounds.midX - side / 2,
      y: bounds.midY - side / 2,
      width: side,
      height: side
    )
  }

  /// A touch anywhere in this view goes to the picker's button, so the whole 44 pt box taps it.
  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    guard isUserInteractionEnabled, !isHidden, alpha > 0.01, bounds.contains(point) else {
      return nil
    }
    let inPicker = convert(CGPoint(x: bounds.midX, y: bounds.midY), to: picker)
    return picker.hitTest(inPicker, with: event) ?? super.hitTest(point, with: event)
  }

  /// The size the AirPlay glyph is drawn at.
  private static let glyph: CGFloat = 28

  /// True on a light sheet, so the button is dark; false (the start) is the white one.
  func setLight(_ light: Bool) {
    picker.tintColor = light ? .black : .white
    picker.activeTintColor = light ? .black : .white
  }

  /// What VoiceOver says for the button.
  func setLabel(_ label: String) {
    picker.accessibilityLabel = label
  }
}
