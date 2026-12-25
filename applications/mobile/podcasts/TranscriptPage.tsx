// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { StatusBar } from "expo-status-bar"
import { Search, X } from "lucide-react-native"
import { View } from "react-native"

import { RoundButton } from "@/apple-look/player/PlayerBars"
import { At } from "@/apple-look/player/PlayerBlock"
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
import type { StoredEpisode } from "@/modules/podcasts/library"
import { HEAD, transcriptFrame } from "@/modules/podcasts/transcriptFrame"

import { TranscriptBar } from "./TranscriptBar"
import { TranscriptView } from "./TranscriptView"
import { type Reading } from "./useReading"

/**
 * The transcript over the whole glass, where the player has one column: the player's colours,
 * Close and Search, the words, and back, play and forward at the foot (transcriptFrame.ts).
 */
export function TranscriptPage({
  episode,
  colors,
  reading,
  onClose,
}: {
  episode: StoredEpisode
  colors: PlayerColors
  reading: Reading
  onClose: () => void
}) {
  const { window, plan, spot } = usePlayerPlan({
    colors,
    title: episode.title,
    middle: true,
  })
  const frame = transcriptFrame(window, plan)
  const { searching, search } = reading
  return (
    <TranscriptGround colors={colors} onClose={onClose}>
      <PlayerSpotProvider value={spot}>
        <TranscriptView
          key={episode.id}
          episode={episode}
          room={frame}
          reading={reading}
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
        <TranscriptBar place={frame.bar} />
        <At x={frame.close.x} y={frame.close.y}>
          <CloseButton onPress={onClose} />
        </At>
        {frame.overSearch && searching ? null : (
          <At x={frame.search.x} y={frame.search.y}>
            <RoundButton
              symbol="magnifyingglass"
              fallback={Search}
              label={searching ? "End the search" : "Search the transcript"}
              selected={searching}
              onPress={() => search(!searching)}
            />
          </At>
        )}
      </PlayerSpotProvider>
    </TranscriptGround>
  )
}

/** The page's ground in the cover's colours. VoiceOver's two-finger scrub closes it. */
export function TranscriptGround({
  colors,
  onClose,
  children,
}: {
  colors: PlayerColors
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <PlayerGround colors={colors}>
      <StatusBar style="light" />
      <View
        testID="podcasts-transcript"
        className="flex-1"
        onAccessibilityEscape={onClose}
        style={{
          backgroundColor: colors.bottom,
          backgroundImage: groundImage(colors),
        }}
      >
        {children}
      </View>
    </PlayerGround>
  )
}

export function CloseButton({ onPress }: { onPress: () => void }) {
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
