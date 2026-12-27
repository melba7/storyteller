// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { useLocalSearchParams, useRouter } from "expo-router"
import { useCallback, useEffect, useSyncExternalStore } from "react"
import { View } from "react-native"

import { closePlayer, playerIsUp } from "@/modules/podcasts/playerGate"
import { player } from "@/modules/podcasts/playerInstance"
import {
  closeTranscript,
  transcriptGone,
  transcriptShown,
} from "@/modules/podcasts/transcriptGate"

import { PlayerClose } from "./PlayerClose"
import { Playing } from "./Playing"
import { CloseButton, TranscriptGround } from "./TranscriptPage"
import { showPlayerPanel } from "./playerPanel"
import { usePlayingColors } from "./usePlayingColors"
import { useTranscriptInPanel } from "./useReading"

/**
 * The transcript over the player, opened in one column (the closed phone, an iPhone) or by a link.
 * It is the page of its own there. Once the phone is unfolded over it, it looks and works as the
 * player with the transcript beside it: Close leaves both, and the lit button only the transcript.
 */
export function TranscriptScreen() {
  const router = useRouter()
  // A link can bring the words to look for ("podcasts/transcript?find=fog").
  const { find = "" } = useLocalSearchParams<{ find?: string }>()
  // The episode and the show are read as they are, so a tick of the clock draws nothing here.
  const episode = useSyncExternalStore(
    player.subscribe,
    () => player.getView().episode,
  )
  const show = useSyncExternalStore(
    player.subscribe,
    () => player.getView().show,
  )
  const colors = usePlayingColors(episode, show)
  const inPanel = useTranscriptInPanel()

  // The gate (transcriptGate.ts) knows the page is up from here to the unmount.
  useEffect(() => {
    transcriptShown()
    return () => transcriptGone()
  }, [])
  // Through the gate, so a double press on Close goes back only once.
  const close = useCallback(() => closeTranscript(router), [router])
  // With nothing loaded there is nothing to read: leave.
  const empty = episode === null
  useEffect(() => {
    if (empty) close()
  }, [empty, close])

  /** Leaves the player under this page too: both go at once, and only this page is seen to go. */
  function leave() {
    const both = playerIsUp()
    closeTranscript(router, both)
    if (both) closePlayer(router)
  }

  if (!episode) {
    // The page is about to leave, and the button is there if it does not.
    return (
      <TranscriptGround colors={colors} onClose={close}>
        <View className="p-safe-offset-2 items-start">
          <CloseButton onPress={close} />
        </View>
      </TranscriptGround>
    )
  }
  return (
    <Playing
      episode={episode}
      show={show ?? null}
      panel="transcript"
      find={find}
      close={<PlayerClose onClose={leave} />}
      onClose={leave}
      // The panels are the player's, which is under this page.
      onPanel={(panel) => {
        showPlayerPanel(panel)
        close()
      }}
      onTranscript={() => {
        // Beside the player the large cover takes its place again, as after every panel.
        if (inPanel) showPlayerPanel("art")
        close()
      }}
    />
  )
}
