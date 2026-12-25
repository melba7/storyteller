// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"

import { findShowByFeed } from "@/modules/podcasts/applePodcasts"
import { chartShowHref } from "@/modules/podcasts/chartHref"
import { type ChartShow } from "@/modules/podcasts/charts"
import { previewHref, pushOnce } from "@/modules/podcasts/routes"

import { useShows } from "./hooks"

/**
 * Where a chart show's tile leads, for a tile that zooms into that page, and which show its menu is
 * about. Until the followed shows are read a tile only opens the preview by a press, without the
 * zoom: a followed show's preview swaps itself for its page, which would break the zoom half way.
 */
export function useChartHref() {
  const router = useRouter()
  const segments = useSegments()
  const shows = useShows()
  return (show: Pick<ChartShow, "feedUrl" | "imageUrl">) => {
    if (shows.loading || shows.data === undefined) {
      return {
        onPress: () => pushOnce(router, previewHref(segments, show.feedUrl)),
      }
    }
    const own = findShowByFeed(shows.data, show.feedUrl)
    return {
      href: chartShowHref(segments, own ? [own] : [], show),
      ...(own ? { showId: own.id } : { feedUrl: show.feedUrl }),
    }
  }
}
