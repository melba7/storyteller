// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Wakes the phone's audio for an episode that is about to play. `setActive` waits until the
// speaker or the headphones are up, and on the main thread everything on the screen stood still
// for that long. So it runs on a queue of its own, as the first thing of a start, while the
// episode is made ready. Nothing waits for it: AVPlayer wakes the audio itself when it is first.
import AVFoundation

enum PodcastAudioSession {
  private static let queue = DispatchQueue(label: "PodcastAudioSession", qos: .userInitiated)

  static func wake() {
    queue.async { try? AVAudioSession.sharedInstance().setActive(true) }
  }
}
