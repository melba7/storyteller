// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A cover is drawn from a copy in its own size, which the picture library (SDWebImage) makes from
// the whole picture in the phone's storage. The library also leaves that copy in memory under the
// whole picture's name, and expo-image has it look there first when the next size is wanted. So
// the full player stretched the tiny cover of the small player, and the blurry result was kept.
// Now every copy is made from the storage.

import UIKit

enum CoverCopyGuard {
  private typealias Load = @convention(c) (
    AnyObject, Selector, NSURL?, UInt, NSDictionary?, AnyObject?, AnyObject
  ) -> AnyObject?

  /// SDWebImage's numbers for the places where it keeps pictures.
  private static let storage = 1
  private static let everywhere = 3

  /// Called once, while the app launches.
  static func install() {
    let load = NSSelectorFromString("loadImageWithURL:options:context:progress:completed:")
    guard let manager = NSClassFromString("SDWebImageManager"),
      let method = class_getInstanceMethod(manager, load)
    else { return }

    let before = unsafeBitCast(method_getImplementation(method), to: Load.self)
    let guarded:
      @convention(block) (AnyObject, NSURL?, UInt, NSDictionary?, AnyObject?, AnyObject)
        -> AnyObject? = { manager, url, options, context, progress, completed in
          before(manager, load, url, options, fromStorage(context), progress, completed)
        }
    method_setImplementation(method, imp_implementationWithBlock(guarded))
  }

  /// What the library is asked for: when that is a copy, it is made from the storage's picture.
  private static func fromStorage(_ context: NSDictionary?) -> NSDictionary? {
    guard let context, context["originalQueryCacheType"] as? Int == everywhere,
      let size = (context["imageThumbnailPixelSize"] as? NSValue)?.cgSizeValue,
      let asked = context.mutableCopy() as? NSMutableDictionary
    else { return context }
    asked["originalQueryCacheType"] = storage
    // One pixel more only gives the copies new names. Under the old ones TestFlight 72.1 left
    // blurry copies on the phone.
    asked["imageThumbnailPixelSize"] = NSValue(
      cgSize: CGSize(width: size.width, height: size.height + 1))
    return asked
  }
}
