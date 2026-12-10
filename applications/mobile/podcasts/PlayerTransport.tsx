// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react-native"
import { useState } from "react"
import { ActivityIndicator, Pressable, View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { Text } from "@/components/ui/text"
import { speedLabel } from "@/modules/podcasts/playbackRules"
import { skipLabel } from "@/modules/podcasts/playbackSettings"
import { transportSizes } from "@/modules/podcasts/playerFrame"
import { player, type usePlayer } from "@/modules/podcasts/playerInstance"
import { skipSymbol } from "@/modules/podcasts/playerLook"

import { SFIcon } from "./SFIcon"
import { SleepTimerButton } from "./SleepTimerSheet"
import { SpeedSheet } from "./SpeedPanel"
import { tap } from "./haptics"
import { useSheet } from "./playerSheetContext"
import { usePlaybackSettings } from "./usePlaybackSettings"

/**
 * The transport row: speed ("1×", opens the speed sheet), skip back, a big play or pause,
 * skip forward and the sleep timer.
 */
export function PlayerTransport({
  view,
}: {
  view: ReturnType<typeof usePlayer>
}) {
  const sheet = useSheet()
  const [showSpeed, setShowSpeed] = useState(false)
  // The row's own width, so a 320 pt screen gets smaller boxes instead of an overflowing row.
  const [rowWidth, setRowWidth] = useState<number | null>(null)
  const sizes = transportSizes(rowWidth)
  return (
    <View
      className="w-full flex-row items-center justify-between"
      onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
    >
      <View className="items-start" style={{ width: sizes.side }}>
        <Pressable
          className="h-11 min-w-11 justify-center active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel={`Playback speed ${speedLabel(view.rate)}`}
          onPress={() => setShowSpeed(true)}
        >
          <Text
            className="text-lg font-semibold"
            style={{ fontVariant: ["tabular-nums"], color: sheet.tint }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {speedLabel(view.rate).replace("x", "×").replace(".0", "")}
          </Text>
        </Pressable>
      </View>
      <SkipBackButton box={sizes.skip} />
      <PlayPauseButton
        isPlaying={view.isPlaying}
        isBuffering={view.isBuffering}
        box={sizes.play}
      />
      <SkipForwardButton box={sizes.skip} />
      <View className="items-end" style={{ width: sizes.side }}>
        <SleepTimerButton />
      </View>
      <SpeedSheet
        visible={showSpeed}
        onClose={() => setShowSpeed(false)}
        rate={view.rate}
        onChange={(rate) => void player.setRate(rate)}
      />
    </View>
  )
}

/** Skip back by the listener's own number of seconds (Profile > Playback). */
export function SkipBackButton({ box }: { box: number }) {
  const { skipBack } = usePlaybackSettings()
  return (
    <SkipButton
      label={skipLabel("back", skipBack)}
      symbol={skipSymbol("back", skipBack)}
      seconds={skipBack}
      box={box}
      icon={RotateCcw}
      onPress={() => {
        tap()
        void player.skip(-skipBack)
      }}
    />
  )
}

/** Skip ahead by the listener's own number of seconds (Profile > Playback). */
export function SkipForwardButton({ box }: { box: number }) {
  const { skipForward } = usePlaybackSettings()
  return (
    <SkipButton
      label={skipLabel("ahead", skipForward)}
      symbol={skipSymbol("ahead", skipForward)}
      seconds={skipForward}
      box={box}
      icon={RotateCw}
      onPress={() => {
        tap()
        void player.skip(skipForward)
      }}
    />
  )
}

/**
 * The big play or pause button, or a spinner while the audio buffers. `box` is the side of the
 * touch box, and the icon is `icon` points (56 unless the caller needs a smaller one).
 */
export function PlayPauseButton({
  isPlaying,
  isBuffering,
  box,
  icon = 56,
}: {
  isPlaying: boolean
  isBuffering: boolean
  box: number
  icon?: number
}) {
  const sheet = useSheet()
  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={{ width: box, height: box }}
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? "Pause" : "Play"}
      onPress={() => {
        tap()
        void player.togglePlayPause()
      }}
    >
      {isBuffering ? (
        <ActivityIndicator color={sheet.ink} accessibilityLabel="Buffering" />
      ) : (
        <SFIcon
          name={isPlaying ? "pause.fill" : "play.fill"}
          size={icon}
          color={sheet.ink}
          fallback={isPlaying ? Pause : Play}
          filled
        />
      )}
    </Pressable>
  )
}

function SkipButton({
  label,
  symbol,
  seconds,
  box,
  icon,
  onPress,
}: {
  label: string
  symbol: SFSymbol
  seconds: number
  /** The side of the touch box. */
  box: number
  icon: typeof RotateCcw
  onPress: () => void
}) {
  const sheet = useSheet()
  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={{ width: box, height: box }}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <SFIcon
        name={symbol}
        size={40}
        color={sheet.ink}
        fallback={icon}
        badge={seconds}
      />
    </Pressable>
  )
}
