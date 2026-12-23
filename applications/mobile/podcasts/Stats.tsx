// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CircleAlert, Smartphone } from "lucide-react-native"
import { useCallback, useEffect, useState } from "react"
import { Alert, ScrollView, View } from "react-native"

import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import { Podcasts } from "@/modules/podcasts/index"
import {
  type Stats as StatsData,
  formatDuration,
  savedRows,
  totalSaved,
} from "@/modules/podcasts/stats"
import { getStats, resetStats } from "@/modules/podcasts/statsNative"

import { DayBars } from "./DayBars"
import { EmptyState } from "./EmptyState"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { SettingsGroup } from "./SettingsGroup"
import { usePageFrame } from "./usePageFrame"

/** The Stats screen: time listened, time saved in five ways, and the last 30 days. */
export function Stats() {
  const { left, right } = usePageFrame()
  // Null until the first read ends.
  const [stats, setStats] = useState<StatsData | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    getStats().then(setStats, () => setFailed(true))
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
          <EmptyState icon={Smartphone} title="Stats need the iOS app" />
        </BelowBar>
      ) : failed ? (
        <BelowBar>
          <EmptyState
            icon={CircleAlert}
            tone="error"
            title="Couldn't load your stats"
            body="Try again in a moment."
            action={{ label: "Try again", onPress: load }}
          />
        </BelowBar>
      ) : stats === null ? (
        <BelowBar>
          <RowsSkeleton place="card" />
        </BelowBar>
      ) : (
        <ScrollView
          className="bg-background flex-1"
          contentContainerClassName="pb-8"
          contentContainerStyle={{ paddingLeft: left, paddingRight: right }}
          contentInsetAdjustmentBehavior="automatic"
        >
          <SettingsGroup title="Totals">
            <View className="py-4">
              <Text className="text-muted-foreground text-sm">
                Time listened
              </Text>
              <Text className="text-4xl font-bold tabular-nums">
                {formatDuration(stats.listened)}
              </Text>
              <Text className="text-muted-foreground pt-4 text-sm">
                Time saved
              </Text>
              <Text className="text-2xl font-bold tabular-nums">
                {formatDuration(totalSaved(stats))}
              </Text>
              {savedRows(stats).map((row) => (
                <View
                  key={row.key}
                  className="flex-row flex-wrap justify-between gap-x-3 pt-2"
                >
                  <Text className="shrink">{row.label}</Text>
                  <Text className="text-muted-foreground">
                    {formatDuration(row.seconds)}
                  </Text>
                </View>
              ))}
            </View>
          </SettingsGroup>
          <SettingsGroup title="Last 30 days">
            <View className="pb-4">
              <DayBars days={stats.days} />
            </View>
          </SettingsGroup>
          <Button variant="outline" className="mt-6" onPress={confirmReset}>
            <Text>Reset stats</Text>
          </Button>
        </ScrollView>
      )}
      <ScreenBar title="Stats" />
    </>
  )
}
