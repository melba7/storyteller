// LOFI-FORK: speed, back, play, forward and sleep of both players (see FORK.md).
import { type LucideIcon, Moon, Pause, Play } from "lucide-react-native"
import { type ReactNode } from "react"
import { ActivityIndicator, View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"

import { PlayerButton } from "./PlayerButton"
import { usePlayerColors, usePlayerSpot } from "./PlayerGround"
import { ROW, transportPlaces } from "./playerPlan"

export interface SkipLook {
  /** Apple's numbered arrow ("gobackward.15"), or another symbol. */
  symbol: SFSymbol
  fallback: LucideIcon
  /** The number for a phone without SF Symbols. */
  badge?: number
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
}

export interface SideLook {
  /** "1.2×", or what is left of the sleep timer ("24m"). */
  text?: string | undefined
  label: string
  onPress: () => void
}

/** The speed, back, a plain big play or pause, forward and the sleep timer, always at one place. */
export function PlayerTransport({
  speed,
  back,
  playing,
  buffering,
  onPlay,
  forward,
  sleep,
}: {
  speed: SideLook
  back: SkipLook
  playing: boolean
  buffering: boolean
  onPlay: () => void
  forward: SkipLook
  sleep: SideLook
}) {
  const colors = usePlayerColors()
  const { width } = usePlayerSpot()
  const places = transportPlaces(width)
  return (
    <PlacedRow places={places} height={ROW.buttons}>
      <PlayerButton
        label={speed.label}
        onPress={speed.onPress}
        width={SIDE_BOX}
        haptic="pick"
      >
        <SideWords text={speed.text ?? "1×"} />
      </PlayerButton>
      <SkipButton {...back} />
      <PlayButton playing={playing} buffering={buffering} onPlay={onPlay} />
      <SkipButton {...forward} />
      <PlayerButton
        label={sleep.label}
        onPress={sleep.onPress}
        width={SIDE_BOX}
        haptic="pick"
      >
        {sleep.text ? (
          <SideWords text={sleep.text} />
        ) : (
          <SFIcon
            name="moon.zzz.fill"
            size={17}
            color={colors.muted}
            fallback={Moon}
          />
        )}
      </PlayerButton>
    </PlacedRow>
  )
}

const SIDE_BOX = 56
const SKIP_BOX = 48
const PLAY_BOX = 56
/** Apple's play is 37 points high, which is a symbol of this size. */
const PLAY_SYMBOL = 42
/** Its round arrows are 29 wide with the number at iOS's own size. */
const SKIP_SYMBOL = 29

/** The big plain symbol, or a spinner while the audio is not there yet. */
export function PlayButton({
  playing,
  buffering,
  onPlay,
}: {
  playing: boolean
  buffering: boolean
  onPlay: () => void
}) {
  const { ink } = usePlayerColors()
  return (
    <PlayerButton
      label={playing ? "Pause" : "Play"}
      onPress={onPlay}
      width={PLAY_BOX}
      disc={PLAY_BOX}
    >
      {buffering ? (
        <ActivityIndicator
          size="large"
          color={ink}
          accessibilityLabel="Buffering"
        />
      ) : (
        <SFIcon
          name={playing ? "pause.fill" : "play.fill"}
          size={PLAY_SYMBOL}
          color={ink}
          fallback={playing ? Pause : Play}
          filled
        />
      )}
    </PlayerButton>
  )
}

export function SkipButton({
  symbol,
  fallback,
  badge,
  label,
  onPress,
}: SkipLook) {
  const { ink } = usePlayerColors()
  return (
    <PlayerButton label={label} onPress={onPress} width={SKIP_BOX}>
      <SFIcon
        name={symbol}
        size={SKIP_SYMBOL}
        color={ink}
        fallback={fallback}
        {...(badge === undefined ? {} : { badge })}
      />
    </PlayerButton>
  )
}

function SideWords({ text }: { text: string }) {
  const { muted } = usePlayerColors()
  return (
    <Text
      variant="second"
      className="font-semibold"
      style={{ color: muted, fontVariant: ["tabular-nums"] }}
      numberOfLines={1}
      maxFontSizeMultiplier={1.15}
    >
      {text}
    </Text>
  )
}

/** Puts each child's middle at its place, counted from the row's middle. */
export function PlacedRow({
  places,
  height,
  children,
}: {
  places: readonly number[]
  height: number
  children: ReactNode[]
}) {
  return (
    <View style={{ height }} pointerEvents="box-none">
      {children.map((child, index) => (
        <View
          key={places[index]}
          pointerEvents="box-none"
          className="absolute inset-y-0 items-center justify-center"
          style={{ left: "50%", width: 0, marginLeft: places[index] ?? 0 }}
        >
          <View pointerEvents="box-none">{child}</View>
        </View>
      ))}
    </View>
  )
}
