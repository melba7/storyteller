// LOFI-FORK: the first row of Settings: the week's listening, which leads to the page Listening
// Stats (see FORK.md).
import { useRouter } from "expo-router"
import { useMemo } from "react"
import { Pressable, View } from "react-native"

import { RowChevron } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { spokenLength, summedLength } from "@/modules/podcasts/lengths"
import {
  ACCOUNT_STATS_HREF,
  pushOnce,
  timedPress,
} from "@/modules/podcasts/routes"

import { SmallBars } from "./ListeningBars"
import { addDays, periodOf } from "./listening"
import { useListening } from "./useListening"

/** The one number that matters first, larger than the names of the settings under it, and its days. */
export function StatsRow() {
  const router = useRouter()
  const { listening } = useListening()
  const week = useMemo(
    () =>
      listening &&
      periodOf(
        addDays(listening.podcasts.days, listening.books.days),
        new Date(),
        7,
      ),
    [listening],
  )
  return (
    <Pressable
      className="active:bg-foreground/10 flex-row items-center gap-3 px-5 py-3.5"
      accessibilityRole="button"
      accessibilityLabel={
        week
          ? `Listening Stats, ${spokenLength(week.seconds) || "nothing"} in the last 7 days`
          : "Listening Stats"
      }
      onPress={timedPress(() => pushOnce(router, ACCOUNT_STATS_HREF))}
    >
      <View className="flex-1">
        <Text variant="second" className="text-muted-foreground">
          Listening Stats
        </Text>
        {/* The number's line is there before the number is. */}
        <Text variant="heading" className="mt-0.5">
          {week ? summedLength(week.seconds) : " "}
          {week ? (
            <Text variant="second" className="text-muted-foreground">
              {"  "}in 7 days
            </Text>
          ) : null}
        </Text>
      </View>
      {week ? <SmallBars bars={week.bars} /> : null}
      <RowChevron />
    </Pressable>
  )
}
