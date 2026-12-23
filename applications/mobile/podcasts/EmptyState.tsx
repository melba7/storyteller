// LOFI-FORK: the podcasts section's screens (see FORK.md).
import type { LucideIcon } from "lucide-react-native"
import { View, useWindowDimensions } from "react-native"

import { fillsScreen } from "@/apple-look/sheetFrame"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

import { PressableScale } from "./PressableScale"

/**
 * What an empty screen shows: an icon in a soft circle, a short title, a line on what to do,
 * and, when there is a next step, one button for it. `tone="error"` colours the icon for
 * something that failed.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
  tone,
}: {
  icon: LucideIcon
  title: string
  body?: string
  action?: { label: string; onPress: () => void }
  tone?: "error"
}) {
  // On a phone on its side the button would lie below the screen's edge.
  const low = fillsScreen(useWindowDimensions())
  return (
    <View className={`items-center gap-3 px-8 ${low ? "py-4" : "py-12"}`}>
      <View className="bg-primary/15 size-16 items-center justify-center rounded-full">
        <Icon
          as={icon}
          size={30}
          className={tone === "error" ? "text-destructive" : "text-primary"}
        />
      </View>
      <Text
        className="text-center text-xl font-bold"
        accessibilityRole="header"
      >
        {title}
      </Text>
      {body ? (
        <Text className="text-muted-foreground text-center text-base">
          {body}
        </Text>
      ) : null}
      {action ? (
        <PressableScale accessibilityRole="button" onPress={action.onPress}>
          <View className="bg-primary mt-2 min-h-11 items-center justify-center rounded-full px-6">
            <Text className="text-primary-foreground font-semibold">
              {action.label}
            </Text>
          </View>
        </PressableScale>
      ) : null}
    </View>
  )
}
