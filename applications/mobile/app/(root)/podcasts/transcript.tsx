// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { SafeAreaProvider } from "react-native-safe-area-context"

import { TranscriptScreen } from "@/podcasts/TranscriptScreen"

/**
 * The page has its own safe-area provider. The app's one provider sits under the root view
 * controller, which a full-screen modal covers, so a turn or an unfold while the page is up may
 * not reach it (Close would stay under the Dynamic Island after turning the phone upright). This
 * one sits in the page's own view controller and starts from the app's measurements, so the
 * first frame is not blank.
 */
export default function PodcastTranscriptScreen() {
  return (
    <SafeAreaProvider>
      <TranscriptScreen />
    </SafeAreaProvider>
  )
}
