// LOFI-FORK: Close and "…" of both players (see docs/POLISH-DESIGN.md, FORK.md).
import { ChevronDown, Ellipsis } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

import { GlassCapsule } from "@/apple-look/GlassCapsule"
import { BUTTON } from "@/apple-look/look"
import { usePlayerColors, usePlayerSpot } from "./PlayerGround"

type Symbol = Pick<SFIconProps, "name" | "fallback">

/** A round glass button as iOS draws the ones in the strip, or a plain symbol elsewhere. */
function BarSymbol({ name, fallback }: Symbol): ReactNode {
  const { ink } = usePlayerColors()
  const { bars } = usePlayerSpot()
  if (bars !== "strip") {
    return (
      <View className="size-11 items-center justify-center">
        <SFIcon name={name} fallback={fallback} size={20} color={ink} />
      </View>
    )
  }
  return (
    <GlassCapsule
      className="items-center justify-center"
      style={{ width: BUTTON.height, height: BUTTON.height }}
    >
      <SFIcon name={name} fallback={fallback} size={19} color={ink} />
    </GlassCapsule>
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
  return (
    <View accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      <BarSymbol name="ellipsis" fallback={Ellipsis} />
    </View>
  )
}
