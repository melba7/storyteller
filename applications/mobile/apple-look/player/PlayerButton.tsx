// LOFI-FORK: a symbol in a player that can be pressed (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { timedPress } from "@/modules/podcasts/routes"
import { pick, tap } from "@/podcasts/haptics"

import { usePlayerColors } from "./PlayerGround"

/**
 * A plain symbol without a circle, as in Apple Podcasts. A faint disc stands behind it only while
 * a finger is on it. The touch area is the whole box.
 */
export function PlayerButton({
  label,
  onPress,
  width,
  height = 48,
  disc = 48,
  haptic = "tap",
  selected,
  testID,
  children,
}: {
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
  width: number
  height?: number
  /** The side of the disc. */
  disc?: number
  haptic?: "tap" | "pick" | false
  selected?: boolean | undefined
  testID?: string | undefined
  children: ReactNode
}) {
  const { ink } = usePlayerColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...(selected === undefined ? {} : { accessibilityState: { selected } })}
      {...(testID ? { testID } : {})}
      onPress={timedPress(() => {
        if (haptic === "tap") tap()
        else if (haptic === "pick") pick()
        onPress()
      })}
      style={{ width, height, alignItems: "center", justifyContent: "center" }}
    >
      {({ pressed }) => (
        <>
          <View
            className="absolute rounded-full"
            style={{
              width: disc,
              height: disc,
              backgroundColor: ink,
              opacity: pressed ? 0.12 : 0,
            }}
          />
          {children}
        </>
      )}
    </Pressable>
  )
}
