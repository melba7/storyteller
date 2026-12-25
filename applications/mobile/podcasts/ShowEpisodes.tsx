// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CloudOff, ListFilter, Podcast, SearchX } from "lucide-react-native"
import { type ReactNode, type RefObject, useCallback } from "react"
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  RefreshControl,
  View,
} from "react-native"

import { useStandingFold } from "@/apple-look/Halves"
import { useTone } from "@/apple-look/Tone"
import { SPACE } from "@/apple-look/look"
import { useListPlace } from "@/apple-look/useListPlace"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import {
  EPISODE_FILTERS,
  type EpisodeFilter,
} from "@/modules/podcasts/episodeRowLook"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import { LIST_TOP } from "@/modules/podcasts/showPage"

import { usePageCame } from "./ComingPage"
import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { RowsSkeleton } from "./RowsSkeleton"
import { SelectionSpacer } from "./SelectionBar"
import { PROBLEM } from "./ShowHeader"
import { ShowSearchField, SpokenLines, useFieldUp } from "./ShowSearch"
import { useBarOverPicture } from "./useBarOverPicture"
import { usePageFrame } from "./usePageFrame"
import { type Selection } from "./useSelection"
import { type ShowItem, type ShowList, useShowList } from "./useShowList"
import { closeOpenRow } from "./useSwipeRow"

/** Every row on this page has the same one, so a row sees no new `here` at a draw. */
export const HERE_SHOW = { show: true }

/** The key function closes over nothing, so the list always gets the same one. */
function itemKey(item: ShowItem) {
  return item.key
}

/**
 * "Episodes", and under it what they are filtered by. In the right half of the open phone it is the
 * page's first line, which stands as high as in Apple's app whatever iOS keeps free for a bar.
 */
export function EpisodesHeading({
  title = "Episodes",
  filter = "all",
  barHeight,
  problem = null,
}: {
  title?: string
  filter?: EpisodeFilter
  barHeight: number
  /** Why the show could not be read again, where its page does not stand beside the list to say it. */
  problem?: string | null
}) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  const first = useStandingFold() !== null
  const chosen = EPISODE_FILTERS.find((entry) => entry.id === filter)
  return (
    <View
      style={{
        // In light mode the show's colour ends over it with an edge, which needs air under it.
        marginTop: first
          ? LIST_TOP - barHeight
          : tone.kind === "cover"
            ? 10
            : 22,
        paddingLeft: left,
        paddingRight: right,
        paddingBottom: SPACE.underHeading,
      }}
    >
      <Text variant="heading" style={{ color: tone.ink }}>
        {title}
      </Text>
      {filter === "all" ? null : (
        <View className="flex-row items-center gap-2">
          <Icon as={ListFilter} size={15} color={tone.quiet} />
          <Text variant="second" style={{ color: tone.quiet }}>
            {`Filtered by: ${chosen?.title ?? ""}`}
          </Text>
        </View>
      )}
      {problem ? (
        <Text
          variant="second"
          className={tone.kind === "cover" ? "" : "text-destructive"}
          style={tone.kind === "cover" ? { color: PROBLEM } : undefined}
          accessibilityRole="alert"
        >
          {problem}
        </Text>
      ) : null}
    </View>
  )
}

/**
 * The episodes of a show in one list, with the field over them. `head` is what stands over it: the
 * show itself on a page of one column, nothing in the right half of the open phone. With `chosen`
 * and `onChoose` the list stands beside an episode: its row is marked, and a tap on another row
 * changes the episode and opens no page.
 */
export function ShowEpisodeList({
  showId,
  list,
  head,
  bar,
  selection,
  chosen,
  onChoose,
}: {
  showId: string
  list: ShowList
  head?: ReactNode
  bar: Pick<ReturnType<typeof useBarOverPicture>, "barHeight" | "onScroll">
  selection?: Selection
  chosen?: string
  onChoose?: (episodeId: string) => void
}) {
  const { show, rows, searching, filter } = list
  const tone = useTone()
  const { left, right } = usePageFrame()
  // On the open phone the show's page and the page of an episode have this same list at the right.
  const half = useStandingFold() !== null
  const place = useListPlace(
    half ? `show:${showId}` : `page:show:${showId}`,
    rows.length,
  )
  const ref = place.ref as RefObject<FlatList<ShowItem> | null>
  const field = useFieldUp(ref, bar.barHeight, searching)
  const came = usePageCame()
  const current = show.data
  // Everything the render function reads is in its list of dependencies, so the list keeps
  // the same one until the show, the selection or the page's sides change.
  const renderItem = useCallback(
    ({ item }: { item: ShowItem }) => {
      if (item.kind === "header")
        return (
          <Text
            variant="heading"
            className="pt-5 pb-1"
            style={{ color: tone.ink, paddingLeft: left, paddingRight: right }}
          >
            {item.title}
          </Text>
        )
      if (!current) return null
      const spoken = item.kind === "found" ? item.spoken : null
      return (
        <View style={{ paddingLeft: left, paddingRight: right }}>
          <EpisodeRow
            episode={item.episode}
            show={current}
            here={HERE_SHOW}
            from={`show:${current.id}`}
            chosen={item.episode.id === chosen}
            last={spoken !== null}
            {...(selection ? { selection } : {})}
            {...(onChoose ? { onChoose } : {})}
          />
          {spoken ? (
            <SpokenLines
              episode={item.episode}
              show={current}
              spoken={spoken}
            />
          ) : null}
        </View>
      )
    },
    [current, selection, chosen, onChoose, tone.ink, left, right],
  )
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    place.onScroll(event)
    bar.onScroll(event)
  }
  return (
    <FlatList<ShowItem>
      className="flex-1"
      style={{ backgroundColor: tone.page }}
      onScrollBeginDrag={closeOpenRow}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      data={rows}
      // On a page of one column the show fills the first screen, so its page slides in with two rows
      // and draws the others on the way.
      initialNumToRender={half ? 6 : 2}
      maxToRenderPerBatch={4}
      windowSize={came ? 7 : 1}
      keyExtractor={itemKey}
      contentInsetAdjustmentBehavior="automatic"
      {...place}
      onScroll={onScroll}
      scrollsToTop={selection?.on !== true}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          onRefresh={list.refresh}
          tintColor={tone.quiet}
        />
      }
      ListHeaderComponent={
        <>
          {head}
          <EpisodesHeading
            title={searching ? "Best Matches" : "Episodes"}
            filter={searching ? "all" : filter}
            barHeight={bar.barHeight}
            // Beside an episode. The show's own page says it in its head.
            problem={chosen === undefined ? null : list.problem}
          />
          <ShowSearchField
            term={list.term}
            onTerm={list.onTerm}
            {...field.fieldProps}
          />
        </>
      }
      ListEmptyComponent={<NoEpisodes list={list} />}
      ListFooterComponent={
        field.footer ?? (selection?.on ? <SelectionSpacer /> : undefined)
      }
      renderItem={renderItem}
      strictMode
    />
  )
}

/** The place of the rows while there are none: still loading, or why not and what to do. */
function NoEpisodes({ list }: { list: ShowList }) {
  const { show, episodes, found, searching, filter } = list
  const { left, right } = usePageFrame()
  if (episodes.loading || (searching && found.searching))
    return <RowsSkeleton place="page" episodes />
  return (
    // The list has no sides of its own (the picture needs the whole width), so the notes bring
    // them: on the closed iPhone Duo they stay clear of the button strip.
    <View style={{ paddingLeft: left, paddingRight: right }}>
      <EmptyState
        {...(searching
          ? {
              icon: SearchX,
              title: found.error ? "Search Didn’t Work" : "No Episodes Found",
              body:
                found.error ??
                "Titles, notes and the words said in this show’s downloaded episodes are searched.",
              ...(found.error ? { tone: "error" as const } : {}),
            }
          : episodes.error
            ? {
                icon: CloudOff,
                tone: "error" as const,
                title: "The Episodes Couldn’t Be Read",
                body: episodes.error,
                action: { label: "Try Again", onPress: () => list.refresh() },
              }
            : filter !== "all"
              ? {
                  icon: ListFilter,
                  title: "No Episodes Match This Filter",
                  action: {
                    label: "Show All Episodes",
                    onPress: () => list.onFilter("all"),
                  },
                }
              : {
                  icon: Podcast,
                  title: "No Episodes Yet",
                  body: isLocalFeedUrl(show.data?.feedUrl ?? "")
                    ? "Files you add appear here."
                    : "This feed has no episodes yet.",
                })}
      />
    </View>
  )
}

/**
 * The list of a show by itself, for the right half of the page of an episode that was opened from
 * it. It is the same list as on the show's page, with the same filter and the same words searched.
 */
export function ShowEpisodes({
  showId,
  chosen,
  onChoose,
}: {
  showId: string
  /** The episode at the left, whose row is marked. */
  chosen?: string
  /** A tap on another row. */
  onChoose?: (episodeId: string) => void
}) {
  const list = useShowList(showId)
  return (
    <ShowEpisodeList
      showId={showId}
      list={list}
      bar={useBarOverPicture()}
      {...(chosen === undefined ? {} : { chosen })}
      {...(onChoose ? { onChoose } : {})}
    />
  )
}
