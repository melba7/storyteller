// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { useLocalSearchParams, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { Search, X } from "lucide-react-native"
import {
  type ReactNode,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react"
import { View } from "react-native"

import { RoundButton } from "@/apple-look/player/PlayerBars"
import { At, PlayerBlock } from "@/apple-look/player/PlayerBlock"
import {
  PlayerGround,
  PlayerSpotProvider,
} from "@/apple-look/player/PlayerGround"
import {
  type PlayerColors,
  groundImage,
} from "@/apple-look/player/playerColors"
import { usePlayerPlan } from "@/apple-look/player/usePlayerPlan"
import { Text } from "@/components/ui/text"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { HEAD, transcriptFrame } from "@/modules/podcasts/transcriptFrame"
import {
  closeTranscript,
  transcriptGone,
  transcriptShown,
} from "@/modules/podcasts/transcriptGate"

import { TranscriptBar } from "./TranscriptBar"
import { TranscriptView } from "./TranscriptView"
import { showPlayerPanel } from "./playerPanel"
import { useKeepAwakeWhile } from "./useKeepAwakeWhile"
import { usePlayingBlock } from "./usePlayingBlock"
import { usePlayingColors } from "./usePlayingColors"

/** This page's own keep-awake tag, so it never switches off another screen's. */
const KEEP_AWAKE_TAG = "podcasts-transcript"

/**
 * The transcript as its own page over the whole display: the player's colours, Close and Search at
 * the top, the words, and back, play and forward at the foot. An open iPhone Duo has the player's
 * own words and buttons beside them, where they stand in the player (transcriptFrame.ts). The page
 * follows the spoken line through a turn or a fold, and keeps the screen on while the audio plays.
 */
export function TranscriptScreen() {
  const router = useRouter()
  // The episode and the show are read as they are, so a tick of the clock draws nothing here.
  const episode = useSyncExternalStore(
    player.subscribe,
    () => player.getView().episode,
  )
  const show = useSyncExternalStore(
    player.subscribe,
    () => player.getView().show,
  )
  const playing = usePlayerValue((v) => v.isPlaying)
  const colors = usePlayingColors(episode, show)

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
  useKeepAwakeWhile(playing && !empty, KEEP_AWAKE_TAG)

  return (
    <PlayerGround colors={colors}>
      <StatusBar style="light" />
      <View
        testID="podcasts-transcript"
        className="flex-1"
        // VoiceOver's two-finger scrub closes the page.
        onAccessibilityEscape={close}
        style={{
          backgroundColor: colors.bottom,
          backgroundImage: groundImage(colors),
        }}
      >
        {episode ? (
          <Reading
            episode={episode}
            show={show ?? null}
            colors={colors}
            close={<CloseButton onPress={close} />}
            onClose={close}
          />
        ) : (
          // Nothing is loaded: the page is about to leave, and the button is there if it does not.
          <View className="p-safe-offset-2 items-start">
            <CloseButton onPress={close} />
          </View>
        )}
      </View>
    </PlayerGround>
  )
}

function Reading({
  episode,
  show,
  colors,
  close,
  onClose,
}: {
  episode: StoredEpisode
  show: Show | null
  colors: PlayerColors
  close: ReactNode
  onClose: () => void
}) {
  // A link can bring the words to look for ("podcasts/transcript?find=fog").
  const { find = "" } = useLocalSearchParams<{ find?: string }>()
  const [searching, setSearching] = useState(find !== "")
  const { block } = usePlayingBlock({
    episode,
    show,
    lit: "transcript",
    // The panels are the player's, which is under this page.
    onPanel: (panel) => {
      showPlayerPanel(panel)
      onClose()
    },
    onTranscript: onClose,
  })
  const { window, plan, spot, onLines } = usePlayerPlan({
    colors,
    title: episode.title,
    middle: !!block.middle,
    mark: !!block.mark,
    menu: true,
  })
  const frame = transcriptFrame(window, plan)

  return (
    <PlayerSpotProvider value={spot}>
      <TranscriptView
        key={episode.id}
        episode={episode}
        frame={frame}
        find={find}
        searching={searching}
        onSearchEnd={() => setSearching(false)}
      />
      {frame.title && !searching ? (
        <View
          className="absolute justify-center"
          style={{ ...frame.title, height: HEAD }}
        >
          <Text
            variant="rowTitle"
            role="heading"
            className="text-center"
            style={{ color: colors.ink }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.4}
          >
            {episode.title}
          </Text>
        </View>
      ) : null}
      {frame.bar ? (
        <TranscriptBar place={frame.bar} />
      ) : (
        <PlayerBlock plan={plan} content={block} onLines={onLines} />
      )}
      <At x={frame.close.x} y={frame.close.y}>
        {close}
      </At>
      {frame.overSearch && searching ? null : (
        <At x={frame.search.x} y={frame.search.y}>
          <RoundButton
            symbol="magnifyingglass"
            fallback={Search}
            label={searching ? "End the search" : "Search the transcript"}
            selected={searching}
            onPress={() => setSearching(!searching)}
          />
        </At>
      )}
    </PlayerSpotProvider>
  )
}

function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <RoundButton
      testID="podcasts-transcript-close"
      symbol="xmark"
      fallback={X}
      label="Close the transcript"
      onPress={onPress}
    />
  )
}
