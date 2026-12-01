// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// When iOS restarts its media services, everything the player held is gone and it stays silent
// until the app restarts. The audio session is set up again, and the episode counts as failed,
// so the next Play loads it again at its last good place (PodcastPlayer+Reload.swift).

import AVFoundation
import Foundation
import PodcastPlayback

@MainActor
extension PodcastPlayer {
  func observeMediaServicesReset() {
    NotificationCenter.default.addObserver(
      forName: AVAudioSession.mediaServicesWereResetNotification,
      object: AVAudioSession.sharedInstance(), queue: .main
    ) { [weak self] _ in
      Task { @MainActor in
        guard let self else { return }
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
        self.wantsToPlay = false
        self.recovery.itemFailed()
        self.publish()
      }
    }
  }
}
