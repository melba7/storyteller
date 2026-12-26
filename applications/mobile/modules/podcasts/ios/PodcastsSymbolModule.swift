// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The app's symbols as a native view (see SymbolView). It is a module of its own, as the volume
// slider is, because an Expo module here has only one native view.

import ExpoModulesCore
import UIKit

public class PodcastsSymbolModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PodcastsSymbol")

    // How large a symbol is, width and height, so its place in a row is right in the first frame.
    // Null for a name this iOS does not know.
    Function("measure") { (name: String, points: Double, weight: String) -> [Double]? in
      guard let image = SymbolView.image(name, CGFloat(points), SymbolView.weight(weight))
      else { return nil }
      return [Double(image.size.width), Double(image.size.height)]
    }

    View(SymbolView.self) {
      Prop("name") { (view: SymbolView, name: String) in view.setName(name) }
      Prop("points") { (view: SymbolView, points: Double) in view.setPoints(points) }
      Prop("weight") { (view: SymbolView, weight: String) in view.setWeight(weight) }
      Prop("moves") { (view: SymbolView, moves: Bool) in view.setMoves(moves) }
      Prop("tint") { (view: SymbolView, color: UIColor?) in view.setTint(color) }
      OnViewDidUpdateProps { (view: SymbolView) in view.draw() }
    }
  }
}
