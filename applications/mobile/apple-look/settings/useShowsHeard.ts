// LOFI-FORK: the shows listened to most, for the page Listening Stats (see FORK.md). Swift counts
// the time of all podcasts together, so a show is told by its number of episodes.
import { useEffect, useState } from "react"

import { rows } from "@/modules/podcasts/db"
import { useShows } from "@/podcasts/hooks"

/** Each show with an episode listened to since then, the one with the most first. */
const SHOWS_HEARD_SQL = `SELECT show_id, COUNT(*) AS heard
  FROM episodes INDEXED BY episodes_history
  WHERE history_at >= ?
  GROUP BY show_id
  ORDER BY heard DESC, MAX(history_at) DESC
  LIMIT 5`

const DAY = 86_400_000

export function useShowsHeard(days: number) {
  const shows = useShows().data
  const [heard, setHeard] = useState<{ id: string; episodes: number }[]>([])
  useEffect(() => {
    let live = true
    rows(SHOWS_HEARD_SQL, [Date.now() - days * DAY]).then(
      (found) => {
        if (!live) return
        setHeard(
          found.map((row) => ({
            id: String(row["show_id"]),
            episodes: Number(row["heard"]),
          })),
        )
      },
      // The rest of the page stands without them.
      () => {},
    )
    return () => {
      live = false
    }
  }, [days])
  return heard.flatMap(({ id, episodes }) => {
    const show = shows?.find((each) => each.id === id)
    return show ? [{ show, episodes }] : []
  })
}
