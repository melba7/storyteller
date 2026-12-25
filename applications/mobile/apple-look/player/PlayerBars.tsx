// LOFI-FORK: Close and "…" of both players (see docs/POLISH-DESIGN.md, FORK.md).
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect"
import { ChevronDown, Ellipsis } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { BUTTON } from "@/apple-look/look"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

import { usePlayerColors, usePlayerSpot } from "./PlayerGround"

const CIRCLE = {
  position: "absolute",
  width: BUTTON.height,
  height: BUTTON.height,
  borderRadius: BUTTON.height / 2,
} as const

/** The circle behind a symbol that is on. */
export const LIT = 38

/** Dark glass, because the ground of a player is dark in light mode too. */
function Circle() {
  const { rest } = usePlayerColors()
  return isLiquidGlassAvailable() ? (
    <GlassView glassEffectStyle="regular" colorScheme="dark" style={CIRCLE} />
  ) : (
    <View style={{ ...CIRCLE, backgroundColor: rest }} />
  )
}

/**
 * A round glass button as iOS draws the ones in the strip, or a plain symbol elsewhere. The symbol
 * lies on the glass and not in it: in a glass that came later, after the phone was turned, it was
 * not drawn.
 */
function BarSymbol({
  name,
  fallback,
  round = false,
  lit = false,
}: Pick<SFIconProps, "name" | "fallback"> & {
  /** On glass everywhere, not only in the strip. */
  round?: boolean
  /** It is on: a white circle with the symbol dark on it, as a filter that is on. */
  lit?: boolean
}): ReactNode {
  const { ink, bottom } = usePlayerColors()
  const { bars } = usePlayerSpot()
  const onGlass = round || bars === "strip"
  return (
    <View
      className="items-center justify-center"
      style={{ width: BUTTON.height, height: BUTTON.height }}
    >
      {onGlass ? <Circle /> : null}
      {lit ? (
        <View
          className="absolute rounded-full"
          style={{ width: LIT, height: LIT, backgroundColor: ink }}
        />
      ) : null}
      <SFIcon
        name={name}
        fallback={fallback}
        size={onGlass ? 19 : 20}
        color={lit ? bottom : ink}
        weight="medium"
      />
    </View>
  )
}

/**
 * The way out of a player: a round button at the top of the strip, a symbol in the corner of a
 * phone on its side, and the grey bar everywhere else. The frame puts it in its place.
 */
export function CloseButton({
  label,
  onPress,
  testID,
}: {
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
  testID?: string
}) {
  const { bars } = usePlayerSpot()
  return (
    <Pressable
      className="active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      {...(testID ? { testID } : {})}
    >
      {bars === "top" ? (
        <View className="h-11 w-32 items-center justify-center">
          <View className="h-1 w-[60px] rounded-full bg-white/45" />
        </View>
      ) : (
        <BarSymbol name="chevron.down" fallback={ChevronDown} />
      )}
    </Pressable>
  )
}

/** What the "…" menu opens from. It takes its look from where the frame puts it. */
export function MenuDots({
  accessibilityLabel,
}: {
  accessibilityLabel: string
}) {
  const { bars } = usePlayerSpot()
  return (
    <View
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Beside the title the dots end where the track does.
      style={{ marginRight: bars === "strip" ? 0 : -13 }}
    >
      <BarSymbol name="ellipsis" fallback={Ellipsis} />
    </View>
  )
}

/** A round button on the transcript's own page: Close, and Search, which is lit while one searches. */
export function RoundButton({
  symbol,
  fallback,
  label,
  selected,
  onPress,
  testID,
}: {
  symbol: SFIconProps["name"]
  fallback: SFIconProps["fallback"]
  /** What VoiceOver reads. */
  label: string
  selected?: boolean
  onPress: () => void
  testID?: string
}) {
  return (
    <Pressable
      className="active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={label}
      {...(selected === undefined ? {} : { accessibilityState: { selected } })}
      onPress={onPress}
      {...(testID ? { testID } : {})}
    >
      <BarSymbol name={symbol} fallback={fallback} round />
    </Pressable>
  )
}
