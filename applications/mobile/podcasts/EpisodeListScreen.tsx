// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import type { LucideIcon } from "lucide-react-native"
import { type ReactElement, useCallback, useMemo } from "react"
import { FlatList } from "react-native"

import { Text } from "@/components/ui/text"
import { getPlaylist } from "@/modules/podcasts/dbPlaylists"
import { ownSigns } from "@/modules/podcasts/episodeRowLook"
import { groupByDay } from "@/modules/podcasts/history"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { type ListSource } from "@/modules/podcasts/listSource"
import { listFacts } from "@/modules/podcasts/playlistLook"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { ListHead } from "./ListHead"
import { type Beside, ListPage, useOwnEpisode } from "./ListPage"
import { TRY_AGAIN, useFreeHeight } from "./ListState"
import { RowsSkeleton } from "./RowsSkeleton"
import { SelectionBar, SelectionSpacer } from "./SelectionBar"
import { type Query, useLibraryQuery, useShows } from "./hooks"
import { useMinuteNow } from "./useMinuteNow"
import { usePageFrame } from "./usePageFrame"
import { type Selection, useSelection } from "./useSelection"
import { useShowMap } from "./useShowMap"
import { useStandingList } from "./useStandingList"
import { closeOpenRow } from "./useSwipeRow"

/** An episode, or the day over the episodes that were heard on it. */
type Item = StoredEpisode | string

const PLAYLIST = "playlist:"

/**
 * The signs this list is made of. A playlist's are in its rules, which its page has read already;
 * for the other lists nothing is read.
 */
function useOwnSigns(source: ListSource) {
  const id = source.startsWith(PLAYLIST) ? source.slice(PLAYLIST.length) : null
  const { data } = useLibraryQuery(
    async () => (id === null ? null : getPlaylist(id)),
    `playlist:${id ?? ""}`,
  )
  const rules = data?.rules
  return useMemo(() => ownSigns(source, rules), [source, rules])
}

/** The key function closes over nothing, so the list always gets the same one. */
function itemKey(item: Item) {
  return typeof item === "string" ? `day:${item}` : item.id
}

interface ListProps {
  source: ListSource
  title: string
  episodes: Query<StoredEpisode[]>
  /** Puts the episodes under the days on which they were heard last. */
  days?: boolean
  /** What the page says when nothing is in the list. */
  empty: {
    icon: LucideIcon
    title: string
    body: string
    action?: { label: string; onPress: () => void }
  }
  /** Plays the list through, for a list that one hears in order. */
  onPlay?: () => void
  /** What a playlist's rules take, under the facts. */
  words?: string | undefined
  /** The most episodes the list reads, and what stands under the last of them. */
  limit?: { count: number; words: string }
}

/**
 * A list of episodes with their words: Latest Episodes, Saved, History and the smart playlists.
 * Without `beside` it is a page of its own. With it the same list stands in the right half of the
 * open phone, beside one of its episodes.
 */
export function EpisodeListScreen({
  beside,
  menu = [],
  ...list
}: ListProps & {
  beside?: Beside | undefined
  /** What the page's "…" has beside Select. */
  menu?: readonly ReactElement[]
}) {
  const selection = useSelection()
  const shows = useShowMap()
  const { data } = list.episodes
  const first = data?.find(({ showId }) => shows.has(showId))?.id
  const own = useOwnEpisode(first)
  if (beside) return <EpisodeList {...list} beside={beside} />
  const episodes = data ?? []
  return (
    <>
      <ListPage
        source={list.source}
        title={list.title}
        episode={own?.chosen ?? (list.episodes.loading ? undefined : null)}
        menu={[
          ...(episodes.length > 0
            ? [
                <Stack.Toolbar.MenuAction
                  key="select"
                  icon="checklist"
                  onPress={selection.start}
                >
                  Select Episodes
                </Stack.Toolbar.MenuAction>,
              ]
            : []),
          ...menu,
        ]}
      >
        <EpisodeList {...list} beside={own} selection={selection} />
      </ListPage>
      {selection.on ? (
        <SelectionBar selection={selection} episodes={episodes} shows={shows} />
      ) : null}
    </>
  )
}

function EpisodeList({
  source,
  title,
  episodes,
  days = false,
  empty,
  onPlay,
  words,
  limit,
  beside,
  selection,
}: ListProps & { beside?: Beside | undefined; selection?: Selection }) {
  const { left, right } = usePageFrame()
  const room = useFreeHeight()
  const shows = useShowMap()
  const showsRead = !useShows().loading
  // Episodes whose show is no longer followed are left out.
  const list = useMemo(
    () => (episodes.data ?? []).filter(({ showId }) => shows.has(showId)),
    [episodes.data, shows],
  )
  const own = useOwnSigns(source)
  // To the minute, so "Today" turns into "Yesterday" though the same rows are read again.
  const minute = useMinuteNow()
  const now = days ? minute : 0
  const items = useMemo<Item[]>(
    () =>
      days
        ? groupByDay(list, now).flatMap((day) => [day.title, ...day.episodes])
        : list,
    [list, days, now],
  )
  const { chosen, onChoose } = beside ?? {}
  const place = useStandingList(
    source,
    items.length,
    items.findIndex((item) => typeof item !== "string" && item.id === chosen),
  )
  // Everything the render function reads is in its list of dependencies, so the list keeps
  // the same one until the shows, the selection or the episode beside it change.
  const renderItem = useCallback(
    ({ item }: { item: Item }) => {
      if (typeof item === "string") {
        return (
          <Text variant="heading" className="pt-6 pb-1">
            {item}
          </Text>
        )
      }
      const show = shows.get(item.showId)
      return show ? (
        <EpisodeRow
          episode={item}
          show={show}
          from={source}
          own={own}
          chosen={item.id === chosen}
          {...(onChoose ? { onChoose } : {})}
          {...(selection ? { selection } : {})}
        />
      ) : null
    },
    [shows, selection, source, own, chosen, onChoose],
  )
  return (
    <FlatList<Item>
      className="bg-background flex-1"
      onScrollBeginDrag={closeOpenRow}
      data={items}
      initialNumToRender={6}
      maxToRenderPerBatch={4}
      windowSize={7}
      keyExtractor={itemKey}
      contentContainerStyle={{
        minHeight: room,
        paddingLeft: left,
        paddingRight: right,
        paddingBottom: 24,
      }}
      contentInsetAdjustmentBehavior="automatic"
      {...place}
      scrollsToTop={!selection?.on}
      extraData={selection?.selected}
      ListHeaderComponent={
        <ListHead
          title={title}
          facts={listFacts(list)}
          words={words}
          onPlay={list.length > 0 ? onPlay : undefined}
        />
      }
      ListEmptyComponent={
        episodes.loading || !showsRead ? (
          <RowsSkeleton place="padded" episodes />
        ) : (
          <EmptyState
            {...(episodes.error
              ? {
                  icon: empty.icon,
                  tone: "error" as const,
                  title: "The Episodes Couldn’t Be Read",
                  body: episodes.error,
                  action: TRY_AGAIN,
                }
              : empty)}
          />
        )
      }
      ListFooterComponent={
        <>
          {limit && (episodes.data?.length ?? 0) >= limit.count ? (
            <Text
              variant="caption"
              className="text-muted-foreground py-6 text-center"
            >
              {limit.words}
            </Text>
          ) : null}
          {selection?.on ? <SelectionSpacer /> : null}
        </>
      }
      renderItem={renderItem}
      strictMode
    />
  )
}
