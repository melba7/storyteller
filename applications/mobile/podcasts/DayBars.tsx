// LOFI-FORK: the podcasts section's screens (see FORK.md). The Books section's stats use it too.
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { formatDuration, lastDays } from "@/modules/podcasts/stats"

const BAR_AREA = 120

/** One bar for each of the last 30 days, `days` in seconds by local day "yyyy-MM-dd". */
export function DayBars({ days }: { days: Record<string, number> }) {
  const bars = lastDays(days, new Date())
  return (
    <>
      <View
        className="mt-3 flex-row items-end gap-0.5"
        style={{ height: BAR_AREA }}
        accessibilityLabel="Listening by day for the last 30 days"
      >
        {bars.map((day) => (
          <View
            key={day.key}
            className="bg-primary flex-1 rounded-t-md"
            style={{ height: Math.max(day.height * BAR_AREA, 1) }}
            accessibilityLabel={`${day.label}, ${formatDuration(day.seconds)}`}
          />
        ))}
      </View>
      <View className="mt-1 flex-row gap-0.5">
        {bars.map((day, index) => (
          // Today's bar is the last one: its label ends where the bars end.
          <View
            key={day.key}
            className={`flex-1 ${index === bars.length - 1 ? "items-end" : "items-center"}`}
          >
            {day.showLabel ? (
              <Text
                className={`text-muted-foreground w-16 text-xs ${index === bars.length - 1 ? "text-right" : "text-center"}`}
                numberOfLines={1}
                maxFontSizeMultiplier={1.6}
              >
                {day.label}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </>
  )
}
