// LOFI-FORK: the listening stats of the Books section (see FORK.md).
import { Link } from "expo-router"

import { GroupedRow, GroupedSection } from "@/apple-look/GroupedList"
import { Podcasts } from "@/modules/podcasts/index"
import { formatDuration } from "@/modules/podcasts/stats"

import { useBookStats } from "./useBookStats"

/** The row in Settings that opens the stats page. Swift counts the time, so there is none without it. */
export function ListeningStatsSection() {
  const { stats } = useBookStats()
  if (Podcasts === null) return null
  return (
    <GroupedSection title="Listening">
      <Link href="/listening-stats" asChild>
        <GroupedRow
          title="Listening stats"
          value={formatDuration(stats.listened)}
          onPress={() => {}}
        />
      </Link>
    </GroupedSection>
  )
}
