// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pressable, View } from "react-native"

import { Text } from "@/components/ui/text"

import { useReady } from "./useReady"

/**
 * What of the playing episode and Up Next is on the phone ("2 episodes ready · 1 h 52 min"),
 * with a "Fill for My Ride" button while there is a connection and something left to save.
 * Nothing when there is nothing playing and nothing queued.
 */
export function ReadyBar({ inset }: { inset?: boolean }) {
  const { line, plan, fill } = useReady()
  if (line === "") return null
  return (
    <View
      className={`items-start gap-2 pb-3 ${inset ? "px-safe-or-4 plus:px-safe-or-5" : ""}`}
    >
      <Text
        className="text-muted-foreground text-sm"
        numberOfLines={2}
        maxFontSizeMultiplier={1.5}
        accessibilityLabel={line}
      >
        {line}
      </Text>
      {plan.length === 0 ? null : (
        <Pressable
          className="bg-primary/15 min-h-11 justify-center rounded-full px-4 active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Fill for my ride"
          accessibilityHint="Saves your next episodes on the phone for the ride length in Profile."
          onPress={fill}
        >
          <Text
            className="text-primary text-sm font-semibold"
            maxFontSizeMultiplier={1.5}
          >
            Fill for My Ride
          </Text>
        </Pressable>
      )}
    </View>
  )
}
