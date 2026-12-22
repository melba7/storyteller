// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useCallback, useEffect, useState } from "react"
import { Alert, ScrollView, View } from "react-native"

import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import { Podcasts } from "@/modules/podcasts/index"
import {
  type Stats as StatsData,
  formatDuration,
  readStats,
  savedRows,
  totalSaved,
} from "@/modules/podcasts/stats"
import { getStats, resetStats } from "@/modules/podcasts/statsNative"

import { DayBars } from "./DayBars"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { usePageFrame } from "./usePageFrame"

/** The Stats screen: time listened, time saved in five ways, and the last 30 days. */
export function Stats() {
  const { left, right } = usePageFrame()
  const [stats, setStats] = useState<StatsData>(() => readStats(null))

  const load = useCallback(() => {
    getStats().then(setStats, () => {})
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function confirmReset() {
    Alert.alert(
      "Reset stats?",
      "This clears the time you listened and the time you saved. It can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset stats",
          style: "destructive",
          onPress: () => {
            resetStats().then(load, () =>
              Alert.alert("Couldn't reset the stats", "Try again in a moment."),
            )
          },
        },
      ],
    )
  }

  return (
    <>
      {Podcasts === null ? (
        <BelowBar>
          <Text className="text-muted-foreground px-8 py-12 text-center">
            Stats need the iOS app.
          </Text>
        </BelowBar>
      ) : (
        <ScrollView
          className="bg-background flex-1"
          contentContainerClassName="pb-8"
          contentContainerStyle={{ paddingLeft: left, paddingRight: right }}
          contentInsetAdjustmentBehavior="automatic"
        >
          <View className="py-4">
            <Text className="text-muted-foreground text-sm">Time listened</Text>
            <Text className="text-4xl font-bold tabular-nums">
              {formatDuration(stats.listened)}
            </Text>
          </View>
          <View className="bg-secondary rounded-3xl p-4">
            <Text className="text-muted-foreground text-sm">Time saved</Text>
            <Text className="text-2xl font-bold tabular-nums">
              {formatDuration(totalSaved(stats))}
            </Text>
            {savedRows(stats).map((row) => (
              <View key={row.key} className="flex-row justify-between pt-2">
                <Text>{row.label}</Text>
                <Text className="text-muted-foreground">
                  {formatDuration(row.seconds)}
                </Text>
              </View>
            ))}
          </View>
          <View className="pt-6 pb-4">
            <Text className="font-semibold">Last 30 days</Text>
            <DayBars days={stats.days} />
          </View>
          <Button variant="outline" onPress={confirmReset}>
            <Text>Reset stats</Text>
          </Button>
        </ScrollView>
      )}
      <ScreenBar title="Stats" />
    </>
  )
}
