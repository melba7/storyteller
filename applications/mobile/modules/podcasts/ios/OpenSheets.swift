// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// react-native-screens drops a sheet that opens while a sheet of another stack of pages slides
// away, and its own stack then opens no sheet any more. So the way from the player of Books to the
// one of Podcasts, or back (lofi/continueListening.ts), waits here until the first one is gone.

import UIKit

enum OpenSheets {
  /// Comes back once no sheet is up any more, or after two seconds.
  @MainActor
  static func gone() async {
    let end = Date().addingTimeInterval(2)
    while isAnyUp, Date() < end {
      try? await Task.sleep(nanoseconds: 50_000_000)
    }
  }

  /// A sheet counts until it has left the screen. iOS's own questions have a window of their own.
  @MainActor
  private static var isAnyUp: Bool {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
      .contains { $0.windowLevel == .normal && $0.rootViewController?.presentedViewController != nil }
  }
}
