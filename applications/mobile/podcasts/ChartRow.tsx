// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"

import { chartShowHref } from "@/modules/podcasts/chartHref"
import { type ChartShow } from "@/modules/podcasts/charts"
import { previewHref, pushOnce } from "@/modules/podcasts/routes"

import { useShows } from "./hooks"

/** Opens a chart show's preview in the tab you are in. */
export function useOpenPreview() {
  const router = useRouter()
  const segments = useSegments()
  return (feedUrl: string) => pushOnce(router, previewHref(segments, feedUrl))
}

/**
 * Where a chart show's tile leads, for a tile that zooms into that page. Until the followed
 * shows are read a tile only opens the preview by a press, without the zoom: a followed show's
 * preview swaps itself for its page, which would break the zoom half way.
 */
export function useChartHref() {
  const segments = useSegments()
  const shows = useShows()
  const open = useOpenPreview()
  return (show: ChartShow) =>
    shows.loading || shows.data === undefined
      ? { onPress: () => open(show.feedUrl) }
      : { href: chartShowHref(segments, shows.data, show) }
}
