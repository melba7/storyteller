// LOFI-FORK: the podcasts section's screens (see FORK.md).
import type { LucideIcon } from "lucide-react-native"
import { View, useWindowDimensions } from "react-native"

import { fillsScreen } from "@/apple-look/sheetFrame"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import type { SheetColors } from "@/modules/podcasts/playerSheet"

import { Arrive } from "./Arrive"
import { PressableScale } from "./PressableScale"

/**
 * What an empty screen shows: an icon in a soft circle, a short title, a line on what to do,
 * and, when there is a next step, one button for it. `tone="error"` colours the icon for
 * something that failed.
 * On a sheet of an artwork's colour pass its `colors`: the theme's own can't be read there.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
  tone,
  colors,
}: {
  icon: LucideIcon
  title: string
  body?: string
  action?: { label: string; onPress: () => void }
  tone?: "error"
  colors?: Pick<SheetColors, "ink" | "tint" | "rest" | "top">
}) {
  // On a phone on its side the button would lie below the screen's edge.
  const low = fillsScreen(useWindowDimensions())
  return (
    <Arrive>
      <View className={`items-center gap-3 px-8 ${low ? "py-4" : "py-12"}`}>
        <View
          className="bg-primary/15 size-16 items-center justify-center rounded-full"
          style={colors && { backgroundColor: colors.rest }}
        >
          <Icon
            as={icon}
            size={30}
            className={tone === "error" ? "text-destructive" : "text-primary"}
            {...(colors ? { color: colors.ink } : {})}
          />
        </View>
        <Text
          className="text-center text-xl font-bold"
          style={colors && { color: colors.ink }}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {body ? (
          <Text
            className="text-muted-foreground text-center text-base"
            style={colors && { color: colors.tint }}
          >
            {body}
          </Text>
        ) : null}
        {action ? (
          <PressableScale accessibilityRole="button" onPress={action.onPress}>
            <View
              className="bg-primary mt-2 min-h-11 items-center justify-center rounded-full px-6"
              style={colors && { backgroundColor: colors.ink }}
            >
              <Text
                className="text-primary-foreground font-semibold"
                style={colors && { color: colors.top }}
              >
                {action.label}
              </Text>
            </View>
          </PressableScale>
        ) : null}
      </View>
    </Arrive>
  )
}
