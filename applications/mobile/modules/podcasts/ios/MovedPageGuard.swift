// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// When React takes a page out of a stack, react-native-screens lays a picture of the page over it, so
// that there is something to see while it goes. But React also takes out a page that only gets another
// place in its stack, and puts it in again at once: the switch "Books | Podcasts" does so with a tab's
// two first pages (apple-look/tabRoots.ts). After two quick taps on it the page was still on the
// screen at that moment. Its picture then stayed on top of it, and no touch came through to the page
// until the app was started again. Now the picture goes when the page is put in again.

import UIKit

@MainActor
enum MovedPageGuard {
  private typealias Covers = @convention(c) (UIViewController, Selector) -> Void
  private typealias Mounts = @convention(c) (UIView, Selector, UIView, Int) -> Void

  /// The picture that lies over each page that was taken out.
  private static let pictures = NSMapTable<UIView, UIView>.weakToWeakObjects()

  /// Called once, while the app launches.
  static func install() {
    let covers = NSSelectorFromString("addSnapshotToView")
    let mounts = NSSelectorFromString("mountChildComponentView:index:")
    guard let page = NSClassFromString("RNSScreen"),
      let stack = NSClassFromString("RNSScreenStackView"),
      let cover = class_getInstanceMethod(page, covers),
      let mount = class_getInstanceMethod(stack, mounts)
    else { return }

    let coverBefore = unsafeBitCast(method_getImplementation(cover), to: Covers.self)
    let noted: @convention(block) (UIViewController) -> Void = { page in
      let top = page.view.subviews.last
      coverBefore(page, covers)
      guard let picture = page.view.subviews.last, picture !== top else { return }
      pictures.setObject(picture, forKey: page.view)
    }
    method_setImplementation(cover, imp_implementationWithBlock(noted))

    let mountBefore = unsafeBitCast(method_getImplementation(mount), to: Mounts.self)
    let bare: @convention(block) (UIView, UIView, Int) -> Void = { stack, page, place in
      pictures.object(forKey: page)?.removeFromSuperview()
      mountBefore(stack, mounts, page, place)
    }
    method_setImplementation(mount, imp_implementationWithBlock(bare))
  }
}
