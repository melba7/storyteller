// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useSyncExternalStore } from "react"
import { SafeAreaProvider } from "react-native-safe-area-context"

import {
  transcriptOver,
  watchTranscript,
} from "@/modules/podcasts/transcriptGate"
import { PlayerScreen } from "@/podcasts/PlayerScreen"

const NOT_DRAWN = { opacity: 0 }

/**
 * The sheet has its own safe-area provider, as the account sheet does (account/_layout.tsx): on
 * an open iPhone Duo the window's strip of buttons is not beside the sheet's controls. Under the
 * transcript's page it is neither drawn nor read out (transcriptGate.ts).
 */
export default function PodcastPlayerScreen() {
  const under = useSyncExternalStore(watchTranscript, transcriptOver)
  return (
    <SafeAreaProvider
      style={under ? NOT_DRAWN : undefined}
      accessibilityElementsHidden={under}
    >
      <PlayerScreen />
    </SafeAreaProvider>
  )
}
