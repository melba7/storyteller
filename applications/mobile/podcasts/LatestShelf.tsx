// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { useMemo } from "react"

import { latestShelfTiles } from "@/modules/podcasts/latestShelf"
import { type Show } from "@/modules/podcasts/library"
import { episodeHref, latestHref } from "@/modules/podcasts/routes"

import { SectionHeader } from "./SectionHeader"
import { ShowShelf } from "./ShowShelf"
import { useLatest } from "./useEpisodeLists"

/**
 * "Latest Episodes >": a shelf of the newest episodes of the followed shows, over New's
 * charts. The header opens the Latest page and a tile opens its episode. Nothing shows until
 * there is an episode.
 */
export function LatestShelf({ shows }: { shows: readonly Show[] }) {
  const router = useRouter()
  const segments = useSegments()
  const latest = useLatest()
  const tiles = useMemo(
    () => latestShelfTiles(latest.data ?? [], shows, Date.now()),
    [latest.data, shows],
  )
  if (tiles.length === 0) return null
  return (
    <>
      <SectionHeader
        title="Latest Episodes"
        onPress={() => router.push(latestHref(segments))}
      />
      <ShowShelf
        shows={tiles.map((tile) => ({
          key: tile.key,
          imageUrl: tile.imageUrl,
          title: tile.title,
          caption: tile.caption,
          onPress: () => router.push(episodeHref(segments, tile.episodeId)),
        }))}
      />
    </>
  )
}
