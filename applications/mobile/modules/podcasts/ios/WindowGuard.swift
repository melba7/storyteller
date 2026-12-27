// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The app fills the glass of an iPhone Duo also when the phone is opened while a page slides. The two
// players and the transcript cover the whole display. While such a page comes or leaves, iOS keeps
// the app's window on the side it has. A turn of the phone waits until the slide is over, but the
// other display is there at once, and when the slide is over iOS does not look again (seen on iOS
// 27.2). So the player lay on its side on a phone that was opened in the half second in which it slid
// up, until the phone was turned. A sheet does not hold the window.
//
// Now the window is looked at when the slide is over. Only one that was left behind lets go of its
// scene and takes it again, in one go, so nobody sees it: iOS gives a window that comes to a scene the
// side and the size of that scene. (Hiding and showing the window gave it the size, but left it
// turned, so a part of the app was cut off.) At every other opening, closing and turn nothing happens
// here.
//
// A phone that is opened just as the slide ends has no slide any more that tells of its end, and its
// window was left behind all the same. So the app's window is also looked at three times in the two
// seconds after every change.

import UIKit

@MainActor
enum WindowGuard {
  private static var watching: [NSKeyValueObservation] = []
  /// The looks that are still to come after the last change.
  private static var looks: Task<Void, Never>?

  /// Called once, while the app launches.
  static func install() {
    // The app's scene comes after the launch, and iOS may bring another one later.
    NotificationCenter.default.addObserver(
      forName: UIScene.didActivateNotification, object: nil, queue: .main
    ) { _ in
      Task { @MainActor in watch() }
    }
  }

  private static func watch() {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    watching = scenes.map { scene in
      scene.observe(\.effectiveGeometry) { scene, _ in
        guard Thread.isMainThread else { return }
        MainActor.assumeIsolated { changed(scene) }
      }
    }
  }

  /// The scene has another size or side. The window comes along by itself, in the same moment, unless
  /// a page is just coming or leaving.
  private static func changed(_ scene: UIWindowScene) {
    for window in scene.windows { lookAfterSlide(window) }
    looks?.cancel()
    looks = Task { @MainActor in
      for pause in [0.2, 0.5, 1.0] {
        try? await Task.sleep(nanoseconds: UInt64(pause * 1_000_000_000))
        guard !Task.isCancelled else { return }
        // Not iOS's own windows over the app, for the keyboard and for alerts.
        for window in scene.windows where window.windowLevel == .normal { bringRound(window) }
      }
    }
  }

  private static func lookAfterSlide(_ window: UIWindow) {
    guard let slide = runningSlide(in: window) else { return }
    slide.animate(alongsideTransition: nil) { _ in
      // iOS lets go of the window right after this.
      Task { @MainActor in bringRound(window) }
    }
  }

  private static func runningSlide(
    in window: UIWindow
  ) -> (any UIViewControllerTransitionCoordinator)? {
    var page = window.rootViewController
    while let current = page {
      if let slide = current.transitionCoordinator { return slide }
      page = current.presentedViewController
    }
    return nil
  }

  private static func bringRound(_ window: UIWindow) {
    // The next page is already on its way, and holds the window again.
    if runningSlide(in: window) != nil { return lookAfterSlide(window) }
    guard !window.isHidden, isLeftBehind(window) else { return }
    let scene = window.windowScene
    let isKey = window.isKeyWindow
    window.windowScene = nil
    window.windowScene = scene
    window.isHidden = false
    if isKey { window.makeKey() }
  }

  /// A window that came along fills its scene, corner on corner. One that did not lies across it, or
  /// has another size.
  private static func isLeftBehind(_ window: UIWindow) -> Bool {
    guard let space = window.windowScene?.coordinateSpace else { return false }
    let corner = window.convert(CGPoint.zero, to: space)
    let size = window.bounds.size
    let room = space.bounds.size
    let off: [CGFloat] = [
      corner.x, corner.y, size.width - room.width, size.height - room.height,
    ]
    return off.contains { abs($0) > 1 }
  }
}
