// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The view around a row that swipes itself (see OwnSwipeView). It is a module of its own, as the
// menu button is, because an Expo module here has only one native view.

import ExpoModulesCore
import UIKit

public class OwnSwipeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OwnSwipe")

    // JavaScript can run in an app that is older than it. Without this its rows open their menu as
    // a sheet from below.
    Constant("holds") { true }

    View(OwnSwipeView.self) {
      Events("onHold")
      Prop("swipes", true) { (view: OwnSwipeView, swipes: Bool) in
        view.swipes = swipes
      }
      // The held menu's entries as JSON, a list of TapMenuEntry; empty or nil for no menu.
      Prop("hold") { (view: OwnSwipeView, json: String?) in
        view.hold.list.json = json ?? ""
      }
      Prop("holdTint") { (view: OwnSwipeView, color: UIColor?) in
        view.hold.list.tint = color
      }
      Prop("holdGround") { (view: OwnSwipeView, color: UIColor?) in
        view.hold.ground = color
      }
      Prop("holdMargin") { (view: OwnSwipeView, margin: Double?) in
        view.hold.margin = CGFloat(margin ?? 12)
      }
      Prop("holdOver") { (view: OwnSwipeView, over: Double?) in
        view.hold.over = CGFloat(over ?? 0)
      }
      Prop("holdCorner") { (view: OwnSwipeView, corner: Double?) in
        view.hold.corner = CGFloat(corner ?? 20)
      }
    }
  }
}
