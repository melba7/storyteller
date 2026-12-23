// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { searchEpisodes } from "@/modules/podcasts/db"
import {
  type DirectoryEpisode,
  searchDirectoryEpisodes,
} from "@/modules/podcasts/directory"
import { normalize } from "@/modules/podcasts/fuzzySearch"
import {
  type StoredEpisode,
  formatDuration,
  formatEpisodeDate,
  formatEpisodeLength,
} from "@/modules/podcasts/library"
import { episodeHref, previewHref, pushOnce } from "@/modules/podcasts/routes"
import { type EpisodeHit } from "@/modules/podcasts/search"
import { searchSpoken } from "@/modules/podcasts/spokenSearch"

import { Artwork } from "./Artwork"
import { PressableScale } from "./PressableScale"
import { useDebouncedSearch } from "./useDebouncedSearch"

export type Scope = "mine" | "all" | "spoken"

const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "All podcasts" },
  { id: "mine", label: "Your shows" },
  { id: "spoken", label: "Spoken" },
]

/** The scopes under the search bar as capsule chips: All podcasts, Your shows, Spoken. */
export function ScopeControl({
  scope,
  onChange,
}: {
  scope: Scope
  onChange: (scope: Scope) => void
}) {
  return (
    <View className="flex-row flex-wrap gap-2" accessibilityRole="tablist">
      {SCOPES.map(({ id, label }) => {
        const selected = scope === id
        return (
          <PressableScale
            key={id}
            haptic="pick"
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(id)}
          >
            <View
              className={`min-h-9 items-center justify-center rounded-full px-4 ${selected ? "bg-primary" : "bg-secondary"}`}
            >
              <Text
                className={
                  selected
                    ? "text-primary-foreground font-semibold"
                    : "font-semibold"
                }
                numberOfLines={1}
              >
                {label}
              </Text>
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

/** One episode result: its picture, title and a grey line. */
export function ResultRow({
  title,
  line,
  imageUrl,
  onPress,
}: {
  title: string
  line: string
  imageUrl: string | null
  onPress: () => void
}) {
  return (
    <PressableScale
      size="row"
      className="active:bg-secondary rounded-xl"
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${line}`}
      onPress={onPress}
    >
      <View className="flex-row items-center gap-3 py-1">
        <Artwork uri={imageUrl} size={60} />
        <View className="flex-1">
          <Text className="text-base font-bold" numberOfLines={2}>
            {title}
          </Text>
          <Text className="text-muted-foreground text-sm" numberOfLines={2}>
            {line}
          </Text>
        </View>
      </View>
    </PressableScale>
  )
}

const join = (parts: string[]) =>
  parts.filter((part) => part !== "").join(" · ")

export type EpisodeRowData = {
  key: string
  /** The library episode behind a "Your shows" hit, which is drawn as a full episode row. */
  episode?: StoredEpisode
  title: string
  line: string
  imageUrl: string | null
  open: () => void
}

type Router = ReturnType<typeof useRouter>

/** The row of an episode of a followed show, drawn as a full episode row. */
function mineRow(
  { episode, showTitle, showImageUrl }: EpisodeHit,
  router: Router,
  segments: string[],
): EpisodeRowData {
  return {
    key: episode.id,
    episode,
    title: episode.title,
    line: join([
      showTitle,
      formatEpisodeDate(episode.publishedAt),
      formatEpisodeLength(episode),
    ]),
    imageUrl: episode.imageUrl ?? showImageUrl,
    open: () => pushOnce(router, episodeHref(segments, episode.id)),
  }
}

/** How many of the followed shows' episodes come first in "All podcasts". */
const MINE_IN_ALL = 5

const sameEpisode = (title: string, show: string) =>
  `${normalize(title)}|${normalize(show)}`

/**
 * Episode search for the words typed: in the followed shows (on the phone), in all of Apple's
 * podcasts (with the best few of the followed shows' episodes in front), or in the words
 * spoken inside downloaded episodes. Only the chosen scope searches.
 */
export function useEpisodeSearch(scope: Scope, term: string) {
  const router = useRouter()
  const segments = useSegments()
  const mine = useDebouncedSearch<EpisodeHit>(
    scope === "mine" ? term : "",
    searchEpisodes,
    250,
  )
  const mineInAll = useDebouncedSearch<EpisodeHit>(
    scope === "all" ? term : "",
    (typed) => searchEpisodes(typed, MINE_IN_ALL),
    250,
  )
  const all = useDebouncedSearch<DirectoryEpisode>(
    scope === "all" ? term : "",
    searchDirectoryEpisodes,
    500,
  )
  const spoken = useDebouncedSearch(
    scope === "spoken" ? term : "",
    searchSpoken,
    400,
  )
  const mineRows = mineInAll.results.map((hit) =>
    mineRow(hit, router, segments),
  )
  // An Apple result that is one of the followed shows' episodes shows only once.
  const known = new Set(
    mineInAll.results.map((hit) =>
      sameEpisode(hit.episode.title, hit.showTitle),
    ),
  )
  const rows: EpisodeRowData[] =
    scope === "mine"
      ? mine.results.map((hit) => mineRow(hit, router, segments))
      : scope === "all"
        ? all.results
            .filter(
              (found) => !known.has(sameEpisode(found.title, found.showTitle)),
            )
            .map((found) => ({
              key: found.id,
              title: found.title,
              line: join([
                found.showTitle,
                formatEpisodeDate(found.publishedAt),
                formatDuration(found.durationSeconds),
              ]),
              imageUrl: found.imageUrl,
              open: () =>
                pushOnce(
                  router,
                  previewHref(segments, found.feedUrl, {
                    guid: found.guid,
                    audioUrl: found.audioUrl,
                  }),
                ),
            }))
        : []
  const state = scope === "mine" ? mine : scope === "all" ? all : spoken
  return { rows, mineRows, spoken: spoken.results, state }
}
