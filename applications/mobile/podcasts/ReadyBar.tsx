// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pressable, View } from "react-native"

import { BUTTON } from "@/apple-look/look"
import { Text } from "@/components/ui/text"

import { useReady } from "./useReady"

/**
 * One quiet line that says what of the playing episode and Up Next is on the phone ("2 episodes
 * ready · 1 h 52 min"), with the words "Fill for My Ride" at its end while there is a connection
 * and something left to save. Nothing when nothing is playing and nothing is queued.
 */
export function ReadyBar() {
  const { line, plan, fill } = useReady()
  if (line === "") return null
  return (
    <View
      className="flex-row flex-wrap items-center gap-x-3"
      style={{ minHeight: BUTTON.touch }}
    >
      <Text
        variant="caption"
        className="text-muted-foreground shrink"
        style={{ fontVariant: ["tabular-nums"] }}
        numberOfLines={3}
        accessibilityLabel={line}
      >
        {line}
      </Text>
      {plan.length === 0 ? null : (
        <Pressable
          className="justify-center active:opacity-60"
          style={{ minHeight: BUTTON.touch }}
          accessibilityRole="button"
          accessibilityLabel="Fill for My Ride"
          accessibilityHint="Saves your next episodes on the phone for a ride as long as you set in Settings."
          onPress={fill}
        >
          <Text variant="pill" className="text-primary">
            Fill for My Ride
          </Text>
        </Pressable>
      )}
    </View>
  )
}
