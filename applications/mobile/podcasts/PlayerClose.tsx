// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { ChevronDown } from "lucide-react-native"
import { Pressable, View, useWindowDimensions } from "react-native"

import { fillsScreen } from "@/apple-look/sheetFrame"
import { Icon } from "@/components/ui/icon"

import { useSheet } from "./playerSheetContext"

/**
 * The grey bar at the top of the player: a tap closes it, like the pull that iOS knows. On a phone
 * on its side the player fills the screen and no pull closes it, so there is a button in the
 * corner above the notch instead.
 */
export function PlayerClose({ onClose }: { onClose: () => void }) {
  const sheet = useSheet()
  const window = useWindowDimensions()
  const button = {
    testID: "podcasts-player-close",
    accessibilityRole: "button" as const,
    accessibilityLabel: "Close the player",
    onPress: onClose,
  }
  if (fillsScreen(window)) {
    return (
      <>
        <View className="h-6" />
        <Pressable
          {...button}
          className="absolute top-1.5 left-1.5 z-10 size-11 items-center justify-center active:opacity-60"
        >
          <Icon as={ChevronDown} size={26} color={sheet.ink} />
        </Pressable>
      </>
    )
  }
  return (
    <Pressable {...button} className="h-6 items-center justify-center">
      <View
        className="h-1.5 w-10 rounded-full"
        style={{ backgroundColor: sheet.rest }}
      />
    </Pressable>
  )
}
