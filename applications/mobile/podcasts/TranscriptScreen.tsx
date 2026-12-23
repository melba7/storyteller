// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { X } from "lucide-react-native"
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react"
import { Pressable, View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Icon } from "@/components/ui/icon"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { sheetColors } from "@/modules/podcasts/playerSheet"
import { transcriptFrame } from "@/modules/podcasts/transcriptFrame"
import {
  closeTranscript,
  transcriptGone,
  transcriptShown,
} from "@/modules/podcasts/transcriptGate"

import { TranscriptBar } from "./TranscriptBar"
import { TranscriptView } from "./TranscriptView"
import { SheetProvider, useSheet } from "./playerSheetContext"
import { useKeepAwakeWhile } from "./useKeepAwakeWhile"

/** This page's own keep-awake tag, so it never switches off another screen's. */
const KEEP_AWAKE_TAG = "podcasts-transcript"

/**
 * The transcript as its own page over the whole display (folded or open, upright or turned): the
 * player's colours, a Close button beside the search field, the lines in a centred reading column
 * and a bar with skip back, play or pause and skip forward at the bottom. The page follows the
 * playing line through a turn or an unfold, and keeps the screen on while the audio plays.
 */
export function TranscriptScreen() {
  const router = useRouter()
  const { width, height, fontScale } = useWindowDimensions()
  const insets = useSafeAreaInsets()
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
  const colors = useMemo(
    () => sheetColors(show?.artworkColor ?? null),
    [show?.artworkColor],
  )
  const frame = transcriptFrame({ width, height, insets, fontScale })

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
    <SheetProvider value={colors}>
      <StatusBar style={colors.ink === "#ffffff" ? "light" : "dark"} />
      <View
        testID="podcasts-transcript"
        className="flex-1"
        // VoiceOver's two-finger scrub closes the page.
        onAccessibilityEscape={close}
        style={{
          backgroundColor: colors.top,
          backgroundImage: `linear-gradient(180deg, ${colors.top}, ${colors.bottom})`,
        }}
      >
        <View
          className="flex-1"
          style={{
            paddingTop: frame.padTop,
            paddingLeft: frame.padLeft,
            paddingRight: frame.padRight,
          }}
        >
          {episode ? (
            <TranscriptView
              key={episode.id}
              episode={episode}
              leading={<CloseButton onPress={close} />}
              searchOnTwoLines={frame.searchOnTwoLines}
              endsAt={1 - (frame.barHeight + frame.padBottom) / height}
            />
          ) : (
            // Nothing is loaded: the page is about to leave, and the button is there if it does not.
            <View className="pb-2">
              <CloseButton onPress={close} />
            </View>
          )}
        </View>
        {episode ? (
          <View style={{ paddingBottom: frame.padBottom }}>
            <TranscriptBar
              height={frame.barHeight}
              left={frame.padLeft}
              right={frame.padRight}
            />
          </View>
        ) : null}
      </View>
    </SheetProvider>
  )
}

/** The round Close button at the top left: 44 pt, the smallest touch target. */
function CloseButton({ onPress }: { onPress: () => void }) {
  const sheet = useSheet()
  return (
    <Pressable
      testID="podcasts-transcript-close"
      className="size-11 items-center justify-center rounded-full active:opacity-60"
      style={{ backgroundColor: sheet.rest }}
      accessibilityRole="button"
      accessibilityLabel="Close the transcript"
      onPress={onPress}
    >
      <Icon as={X} size={20} color={sheet.ink} />
    </Pressable>
  )
}
