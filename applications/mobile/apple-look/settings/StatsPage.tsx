// LOFI-FORK: the Settings page Listening Stats, for podcasts and books together (see FORK.md).
import { ChartBar, CircleAlert, Smartphone } from "lucide-react-native"
import { useMemo, useState } from "react"
import { View } from "react-native"

import { Segments } from "@/apple-look/Segments"
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { Podcasts } from "@/modules/podcasts/index"
import { summedLength } from "@/modules/podcasts/lengths"
import { EmptyState } from "@/podcasts/EmptyState"
import { useMinuteNow } from "@/podcasts/useMinuteNow"

import { ListeningBars } from "./ListeningBars"
import { SettingsPage } from "./SettingsPage"
import {
  BooksHeard,
  Numbers,
  ResetStats,
  Saved,
  ShowsHeard,
} from "./StatsGroups"
import { addDays, comparison, dayWords, periodOf } from "./listening"
import { type Listening, useListening } from "./useListening"

const PERIODS = [
  { id: "week", label: "7 Days", count: 7 },
  { id: "month", label: "30 Days", count: 30 },
] as const

export function StatsPage() {
  const { listening, failed, load } = useListening()
  return (
    <SettingsPage title="Listening Stats">
      {Podcasts === null ? (
        <EmptyState icon={Smartphone} title="Stats Need the iOS App" />
      ) : failed ? (
        <EmptyState
          icon={CircleAlert}
          tone="error"
          title="Your Stats Couldn’t Be Read"
          body="Try again in a moment."
          action={{ label: "Try Again", onPress: load }}
        />
      ) : listening === null ? null : listening.podcasts.listened +
          listening.books.listened ===
        0 ? (
        <EmptyState
          icon={ChartBar}
          title="Nothing Heard Yet"
          body="Podcasts and audiobooks count from the first minute you listen."
        />
      ) : (
        <Content listening={listening} load={load} />
      )}
    </SettingsPage>
  )
}

function Content({
  listening,
  load,
}: {
  listening: Listening
  load: () => void
}) {
  const [shown, setShown] = useState<"week" | "month">("week")
  const count = shown === "week" ? 7 : 30
  const { podcasts, books } = listening
  const today = new Date(useMinuteNow()).toDateString()
  const periods = useMemo(() => {
    const now = new Date(today)
    return {
      all: periodOf(addDays(podcasts.days, books.days), now, count),
      podcasts: periodOf(podcasts.days, now, count),
      books: periodOf(books.days, now, count),
    }
  }, [podcasts, books, count, today])
  return (
    <>
      <View className="pt-6">
        <Segments
          items={PERIODS}
          chosen={shown}
          label="Time shown"
          fill
          onChoose={setShown}
        />
      </View>
      {/* First all that the switch over it changes, then what has been counted from the start. */}
      <TimeAndBars key={shown} period={periods.all} />
      <Numbers
        podcasts={periods.podcasts.seconds}
        books={periods.books.seconds}
      />
      <ShowsHeard days={count} />
      <Numbers
        title="All Time"
        podcasts={podcasts.listened}
        books={books.listened}
      />
      <Saved listening={listening} />
      <BooksHeard times={books.books} />
      <ResetStats listening={listening} onDone={load} />
    </>
  )
}

/** The time as the page's largest words, and the days under it. */
function TimeAndBars({ period }: { period: ReturnType<typeof periodOf> }) {
  const tone = useTone()
  const [day, setDay] = useState<string | null>(null)
  const chosen = period.bars.find(({ key }) => key === day)
  const line = chosen ? dayWords(chosen) : comparison(period)
  return (
    <View className="px-5 pt-6">
      <Text
        variant="pageTitleTall"
        numberOfLines={1}
        adjustsFontSizeToFit
        accessibilityLiveRegion="polite"
      >
        {summedLength(chosen ? chosen.seconds : period.seconds)}
      </Text>
      <Text variant="second" style={{ color: tone.quiet }} className="pt-0.5">
        {line ?? `In the last ${period.bars.length} days`}
      </Text>
      <View className="pt-6">
        <ListeningBars bars={period.bars} chosen={day} onChoose={setDay} />
      </View>
    </View>
  )
}
