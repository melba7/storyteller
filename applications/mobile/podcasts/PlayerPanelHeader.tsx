// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { View, useWindowDimensions } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated"

import { Text } from "@/components/ui/text"
import {
  HEADER_ART,
  HEADER_GAP,
  PLAYER_WORDS_MAX_SCALE,
  headerRowHeight,
} from "@/modules/podcasts/playerFrame"

import { Artwork } from "./Artwork"
import { PlayerMenu } from "./PlayerMenu"
import { type PlayerPanel } from "./PlayerPages"
import { PressableScale } from "./PressableScale"
import { useSheet } from "./playerSheetContext"

/**
 * The top of the player while a panel is open: the small artwork, the episode's title over the
 * show, and the "..." menu. A tap on the artwork brings the big one back.
 */
export function PlayerPanelHeader({
  uri,
  title,
  show,
  progress,
  inset,
  onPanel,
  onShow,
}: {
  uri: string | null
  title: string
  /** The show's title, or null when there is none to go to. */
  show: string | null
  progress: SharedValue<number>
  /** More room at the left, clear of the close button of a low window. */
  inset: number
  onPanel: (panel: PlayerPanel) => void
  onShow: () => void
}) {
  const sheet = useSheet()
  const { fontScale } = useWindowDimensions()
  // The thumbnail takes over from the big artwork as that one arrives.
  const arrive = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, (progress.get() - 0.75) / 0.25)),
  }))
  return (
    <View
      className="flex-row items-center gap-3"
      style={{
        height: headerRowHeight(fontScale),
        marginBottom: HEADER_GAP,
        paddingLeft: inset,
      }}
    >
      <Animated.View style={arrive}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Show the artwork"
          onPress={() => onPanel("art")}
        >
          <Artwork uri={uri} size={HEADER_ART} className="rounded-[6px]" />
        </PressableScale>
      </Animated.View>
      <View className="flex-1">
        <Text
          className="text-base font-bold"
          style={{ color: sheet.ink }}
          numberOfLines={1}
          maxFontSizeMultiplier={PLAYER_WORDS_MAX_SCALE}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {show === null ? null : (
          <Text
            className="text-sm"
            style={{ color: sheet.tint }}
            numberOfLines={1}
            maxFontSizeMultiplier={PLAYER_WORDS_MAX_SCALE}
            accessibilityRole="button"
            accessibilityLabel={`Go to the show ${show}`}
            onPress={onShow}
          >
            {show}
          </Text>
        )}
      </View>
      <PlayerMenu onPanel={onPanel} />
    </View>
  )
}
