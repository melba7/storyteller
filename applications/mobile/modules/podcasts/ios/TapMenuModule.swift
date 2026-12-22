// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The app's own menu button as a native view (see TapMenuView). It is a module of its own, as the
// volume slider is, because an Expo module here has only one native view.

import ExpoModulesCore
import UIKit

public class TapMenuModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TapMenu")

    View(TapMenuView.self) {
      Events("onSelect")
      Prop("entries") { (view: TapMenuView, json: String) in view.setEntries(json) }
      Prop("label") { (view: TapMenuView, label: String?) in view.setLabel(label) }
      Prop("disabled") { (view: TapMenuView, disabled: Bool) in view.setDisabled(disabled) }
      Prop("tint") { (view: TapMenuView, color: UIColor?) in view.setTint(color) }
    }
  }
}
