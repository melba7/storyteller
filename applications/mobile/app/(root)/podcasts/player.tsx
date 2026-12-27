// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useSyncExternalStore } from "react"
import { View } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"

import {
  transcriptOver,
  watchTranscript,
} from "@/modules/podcasts/transcriptGate"
import { PlayerScreen } from "@/podcasts/PlayerScreen"

const HERE = { flex: 1 } as const
/**
 * Far below the screen. Not see-through: when the phone was opened meanwhile, the glass circles of
 * Close and "…" did not come back.
 */
const AWAY = { ...HERE, transform: [{ translateY: 10000 }] } as const

/**
 * The sheet has its own safe-area provider, as the account sheet does (account/_layout.tsx): on
 * an open iPhone Duo the window's strip of buttons is not beside the sheet's controls. Under the
 * transcript's page it is neither seen nor read out (transcriptGate.ts).
 */
export default function PodcastPlayerScreen() {
  const under = useSyncExternalStore(watchTranscript, transcriptOver)
  return (
    <SafeAreaProvider>
      <View
        style={under ? AWAY : HERE}
        accessibilityElementsHidden={under}
        collapsable={false}
      >
        <PlayerScreen />
      </View>
    </SafeAreaProvider>
  )
}
