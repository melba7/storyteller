// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// React Native measures its texts on the JavaScript thread, and holds the lock of its measured
// texts meanwhile. Every text measured makes a text storage, which tells the whole app about itself
// with a notification. iOS 27's search field (the Podcasts Search tab has one) listens for that
// notification of its own text on the main queue, and goes on listening when the field is gone: a
// text made at the same address is heard too, and then the JavaScript thread waits for the main
// thread. When the main thread lays out a page itself at that moment (a page slides in, an iPhone
// Duo is opened), it waits for that lock, and the app stands still for good.
// Nobody has to hear of a text that is only measured, so off the main thread that notification
// goes nowhere.

import UIKit

enum TextNoticeGuard {
  private typealias Post = @convention(c) (
    NotificationCenter, Selector, NSString?, AnyObject?, NSDictionary?
  ) -> Void

  /// Called once, while the app launches.
  static func install() {
    let selector = #selector(NotificationCenter.post(name:object:userInfo:))
    guard let method = class_getInstanceMethod(NotificationCenter.self, selector) else { return }
    let before = unsafeBitCast(method_getImplementation(method), to: Post.self)
    let notices: [NSString] = [
      NSTextStorage.willProcessEditingNotification.rawValue as NSString,
      NSTextStorage.didProcessEditingNotification.rawValue as NSString,
    ]
    let guarded:
      @convention(block) (NotificationCenter, NSString?, AnyObject?, NSDictionary?) -> Void = {
        center, name, object, info in
        if pthread_main_np() == 0, let name, notices.contains(where: { $0.isEqual(name) }) { return }
        before(center, selector, name, object, info)
      }
    method_setImplementation(method, imp_implementationWithBlock(guarded))
  }
}
