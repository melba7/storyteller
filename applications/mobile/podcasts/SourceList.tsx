// LOFI-FORK: a list beside the episode that was opened from it (see docs/POLISH-DESIGN.md, FORK.md).
import { type ListSource } from "@/modules/podcasts/listSource"

/**
 * The list named by `source`, for the right half of an episode's page. It is the same list with the
 * same rows, order, filter and place as on its own page. `chosen` is the episode at the left, whose
 * row is marked. A tap on another row calls `onChoose` and opens no page.
 */
export function SourceList(_props: {
  source: ListSource
  chosen: string
  onChoose: (episodeId: string) => void
}) {
  return null
}
