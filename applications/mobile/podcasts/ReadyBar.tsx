// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pressable, View } from "react-native"

import { BUTTON } from "@/apple-look/look"
import { Text } from "@/components/ui/text"

import { useReady } from "./useReady"

/** What a finger's room has over and under a line of these words. */
const LINE_AROUND = (BUTTON.touch - 18) / 2

/**
 * The ride's line on Home, under "Up Next" or at the end of its row (`atEnd`). Until the downloads
 * are read it is empty and keeps its place, for what comes under it.
 */
export function ReadyBar({ atEnd = false }: { atEnd?: boolean }) {
  const ready = useReady()
  if (ready.line === "") {
    return (
      <Text variant="caption" accessible={false}>
        {" "}
      </Text>
    )
  }
  return <ReadyLine ready={ready} variant="caption" atEnd={atEnd} />
}

/**
 * One quiet line that says what of the playing episode and Up Next is on the phone ("2 episodes
 * ready · 1h 52m"), with the words "Fill for My Ride" at its end while there is a connection and
 * something left to save.
 */
export function ReadyLine({
  ready: { line, plan, fill },
  variant,
  atEnd = false,
}: {
  ready: ReturnType<typeof useReady>
  variant: "caption" | "second"
  atEnd?: boolean
}) {
  return (
    <View
      className={`flex-row flex-wrap items-center gap-x-3 gap-y-1 ${atEnd ? "justify-end" : ""}`}
    >
      <Text
        variant={variant}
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
          // Room for a finger over and under its line, which stays one line of words high.
          style={{ height: BUTTON.touch, marginVertical: -LINE_AROUND }}
          accessibilityRole="button"
          accessibilityLabel="Fill for My Ride"
          accessibilityHint="Saves your next episodes on the phone for a ride as long as you set in Settings."
          onPress={fill}
        >
          <Text variant={variant} className="text-primary font-semibold">
            Fill for My Ride
          </Text>
        </Pressable>
      )}
    </View>
  )
}
