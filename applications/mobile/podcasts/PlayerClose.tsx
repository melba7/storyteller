// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { ChevronDown } from "lucide-react-native"
import { View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { fillsScreen } from "@/apple-look/sheetFrame"
import { stripButton } from "@/apple-look/stripColumn"
import { Icon } from "@/components/ui/icon"

import { PressableScale } from "./PressableScale"
import { useSheet } from "./playerSheetContext"

/**
 * The grey bar at the top of the player: a tap closes it, like the pull that iOS knows. On a phone
 * on its side the player fills the screen and no pull closes it, so there is a button in the
 * corner above the notch instead. A closed iPhone Duo may have its camera in that corner: there the
 * button is in the strip at the side, as the Books player's.
 */
export function PlayerClose({ onClose }: { onClose: () => void }) {
  const sheet = useSheet()
  const window = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const strip = useVerticalBarEdgeIOS()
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
        <View
          className="absolute z-10"
          style={stripButton(window, strip, insets) ?? { top: 6, left: 6 }}
        >
          <PressableScale {...button}>
            <View className="size-11 items-center justify-center">
              <Icon as={ChevronDown} size={26} color={sheet.ink} />
            </View>
          </PressableScale>
        </View>
      </>
    )
  }
  return (
    <PressableScale {...button}>
      <View className="h-6 items-center justify-center">
        <View
          className="h-1.5 w-10 rounded-full"
          style={{ backgroundColor: sheet.rest }}
        />
      </View>
    </PressableScale>
  )
}
