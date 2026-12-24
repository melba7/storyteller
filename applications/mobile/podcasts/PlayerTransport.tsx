// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react-native"
import { useState } from "react"
import { ActivityIndicator, View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { Text } from "@/components/ui/text"
import { skipLabel } from "@/modules/podcasts/playbackSettings"
import { playGlyph, transportSizes } from "@/modules/podcasts/playerFrame"
import {
  player,
  type usePlayer,
  usePlayerValue,
} from "@/modules/podcasts/playerInstance"
import { skipSymbol, speedWords } from "@/modules/podcasts/playerLook"

import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"
import { SleepTimerButton } from "./SleepTimerSheet"
import { SpeedSheet } from "./SpeedPanel"
import { useSheet } from "./playerSheetContext"
import { usePlaybackSettings } from "./usePlaybackSettings"

/**
 * The transport row: the speed, skip back, a big play or pause, skip forward and the sleep timer.
 */
export function PlayerTransport({
  view,
  low = false,
}: {
  view: ReturnType<typeof usePlayer>
  /** Short of height: a smaller play button. */
  low?: boolean
}) {
  // The row's own width, so a 320 pt screen gets smaller boxes instead of an overflowing row.
  const [rowWidth, setRowWidth] = useState<number | null>(null)
  const sizes = transportSizes(rowWidth, low)
  return (
    <View
      className="w-full flex-row items-center justify-between"
      onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
    >
      <SpeedButton width={sizes.side} />
      <SkipBackButton box={sizes.skip} />
      <PlayPauseButton
        isPlaying={view.isPlaying}
        isBuffering={view.isBuffering}
        box={sizes.play}
      />
      <SkipForwardButton box={sizes.skip} />
      <SleepTimerButton width={sizes.side} />
    </View>
  )
}

/** The speed as text ("1×"), which opens the speed choices. */
function SpeedButton({ width }: { width: number }) {
  const sheet = useSheet()
  const rate = usePlayerValue((v) => v.rate)
  const [open, setOpen] = useState(false)
  const words = speedWords(rate)
  return (
    <>
      <PressableScale
        haptic="pick"
        accessibilityRole="button"
        accessibilityLabel={words.accessibilityLabel}
        onPress={() => setOpen(true)}
      >
        <View className="h-12 items-center justify-center" style={{ width }}>
          <Text
            className="text-lg font-bold"
            style={{ color: sheet.tint, fontVariant: ["tabular-nums"] }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            adjustsFontSizeToFit
          >
            {words.text}
          </Text>
        </View>
      </PressableScale>
      <SpeedSheet
        visible={open}
        onClose={() => setOpen(false)}
        rate={rate}
        onChange={(next) => void player.setRate(next)}
      />
    </>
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
      onPress={() => void player.skip(-skipBack)}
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
      onPress={() => void player.skip(skipForward)}
    />
  )
}

/**
 * The big play or pause button: the plain symbol in the sheet's ink, as in Apple Podcasts. A
 * spinner stands in its place while the audio buffers. `box` is the side of the touch box.
 */
export function PlayPauseButton({
  isPlaying,
  isBuffering,
  box,
}: {
  isPlaying: boolean
  isBuffering: boolean
  box: number
}) {
  const sheet = useSheet()
  return (
    <PressableScale
      style={{
        width: box,
        height: box,
        alignItems: "center",
        justifyContent: "center",
      }}
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? "Pause" : "Play"}
      onPress={() => void player.togglePlayPause()}
    >
      {isBuffering ? (
        <ActivityIndicator
          size="large"
          color={sheet.ink}
          accessibilityLabel="Buffering"
        />
      ) : (
        <SFIcon
          name={isPlaying ? "pause.fill" : "play.fill"}
          size={playGlyph(box)}
          color={sheet.ink}
          fallback={isPlaying ? Pause : Play}
          filled
        />
      )}
    </PressableScale>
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
    <PressableScale
      style={{
        width: box,
        height: box,
        alignItems: "center",
        justifyContent: "center",
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <SFIcon
        name={symbol}
        size={34}
        color={sheet.ink}
        fallback={icon}
        badge={seconds}
      />
    </PressableScale>
  )
}
