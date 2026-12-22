// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The view around a row that swipes itself (see OwnSwipeView). It is a module of its own, as the
// menu button is, because an Expo module here has only one native view.

import ExpoModulesCore

public class OwnSwipeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OwnSwipe")

    View(OwnSwipeView.self) {
      Prop("swipes", true) { (view: OwnSwipeView, swipes: Bool) in
        view.swipes = swipes
      }
    }
  }
}
