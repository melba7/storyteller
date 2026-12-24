// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { CloudOff, ListFilter, Podcast, SearchX } from "lucide-react-native"
import { useCallback, useMemo, useState } from "react"
import { Alert, FlatList, RefreshControl, View } from "react-native"

import { Text } from "@/components/ui/text"
import { useIsFocused } from "@/hooks/useIsFocused"
import { followUpNew } from "@/modules/podcasts/automaticRun"
import { unsubscribe } from "@/modules/podcasts/db"
import { refreshShow } from "@/modules/podcasts/dbFeeds"
import {
  type EpisodeListItem,
  archivedCount,
  arrangeEpisodes,
  episodesInView,
} from "@/modules/podcasts/episodeList"
import {
  type EpisodeFilter,
  filterEpisodes,
} from "@/modules/podcasts/episodeRowLook"
import { statusBarOnWash } from "@/modules/podcasts/headerWash"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { pushOnce, settingsHref, tabBase } from "@/modules/podcasts/routes"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { SelectionBar } from "./SelectionBar"
import { showBarItems } from "./ShowBarButtons"
import { ShowHeader } from "./ShowHeader"
import {
  type ShowFound,
  ShowSearchField,
  SpokenLines,
  useFieldUp,
  useShowSearch,
} from "./ShowSearch"
import { useEpisodes, useHeldWhileLeaving, usePageShow } from "./hooks"
import { useBarOverPicture } from "./useBarOverPicture"
import { useDownloadedIds } from "./useDownloads"
import { useSelection } from "./useSelection"
import { closeOpenRow } from "./useSwipeRow"

/** Every row on this page has the same one, so a row sees no new `here` at a draw. */
const HERE_SHOW = { show: true }

/** A row of the list: the arranged episodes, or while searching what was found. */
type Item = EpisodeListItem | ({ kind: "found"; key: string } & ShowFound)

/** The key function closes over nothing, so the list always gets the same one. */
function itemKey(item: Item) {
  return item.key
}

export function PodcastShow({ id }: { id: string }) {
  const router = useRouter()
  const segments = useSegments()
  // Set while the show is being removed: the page keeps what it shows until it has slid away.
  const [leaving, setLeaving] = useState(false)
  const show = useHeldWhileLeaving(usePageShow(id), leaving)
  const episodes = useHeldWhileLeaving(useEpisodes(id), leaving)
  const [refreshing, setRefreshing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [filter, setFilter] = useState<EpisodeFilter>("all")
  const [term, setTerm] = useState("")
  const searching = term.trim() !== ""
  const found = useShowSearch(term, episodes.data)
  const downloaded = useDownloadedIds()
  const selection = useSelection()
  const { begin } = selection
  const { barHeight, titleInBar, onTitleBottom, onScroll } = useBarOverPicture()
  const field = useFieldUp<Item>(barHeight, searching)
  const focused = useIsFocused()
  const items = useMemo(() => {
    if (!show.data) return []
    // The Archived filter has to see the archived episodes the view hides.
    const view =
      filter === "archived"
        ? { ...show.data.settings, showArchived: true }
        : show.data.settings
    return arrangeEpisodes(
      filterEpisodes(episodes.data ?? [], filter, downloaded),
      view,
    )
  }, [episodes.data, show.data, filter, downloaded])
  const rows = useMemo<Item[]>(
    () =>
      searching
        ? found.results.map((hit) => ({
            kind: "found" as const,
            key: `found:${hit.episode.id}`,
            ...hit,
          }))
        : items,
    [searching, found.results, items],
  )
  const shows = useMemo(
    () => new Map(show.data ? [[show.data.id, show.data]] : []),
    [show.data],
  )
  // Everything the render function reads is in its list of dependencies, so the list keeps
  // the same one until the show or the selection changes.
  const renderItem = useCallback(
    ({ item }: { item: Item }) =>
      item.kind === "header" ? (
        <Text variant="h4" className="px-safe-or-4 plus:px-safe-or-5 pt-4 pb-1">
          {item.title}
        </Text>
      ) : show.data ? (
        <View className="px-safe-or-4 plus:px-safe-or-5">
          <EpisodeRow
            episode={item.episode}
            show={show.data}
            selection={selection}
            here={HERE_SHOW}
          />
          {item.kind === "found" && item.spoken ? (
            <SpokenLines
              episode={item.episode}
              show={show.data}
              spoken={item.spoken}
            />
          ) : null}
        </View>
      ) : null,
    [show.data, selection],
  )

  async function refresh() {
    setRefreshing(true)
    setProblem(null)
    try {
      await followUpNew(await refreshShow(id, { force: true }))
    } catch (cause) {
      setProblem(readableError(cause))
    } finally {
      setRefreshing(false)
    }
  }

  function confirmUnsubscribe(title: string) {
    const own = isLocalFeedUrl(show.data?.feedUrl ?? "")
    Alert.alert(
      own ? `Delete ${title}?` : `Unsubscribe from ${title}?`,
      own
        ? "Every file you added is deleted from this phone. The originals in the Files app stay."
        : "The show and its episodes are removed from your library.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: isLocalFeedUrl(show.data?.feedUrl ?? "")
            ? "Delete"
            : "Unsubscribe",
          style: "destructive",
          onPress: () => {
            setLeaving(true)
            unsubscribe(id).then(
              () => {
                goBack()
              },
              (cause: unknown) => {
                setLeaving(false)
                setProblem(readableError(cause))
              },
            )
          },
        },
      ],
    )
  }

  /** Back within this tab's stack, not into the other tab. */
  function goBack() {
    if (router.canGoBack()) router.back()
    else router.navigate(tabBase(segments))
  }

  const current = show.data
  return (
    <>
      {show.loading ? (
        <BelowBar>
          <RowsSkeleton episodes />
        </BelowBar>
      ) : !current ? (
        <BelowBar>
          <EmptyState
            icon={show.error ? CloudOff : SearchX}
            {...(show.error ? { tone: "error" as const } : {})}
            title={show.error ? "This show didn't open" : "Show not found"}
            body={show.error ?? "This show isn't in your library."}
            action={{ label: "Back", onPress: goBack }}
          />
        </BelowBar>
      ) : (
        <FlatList<Item>
          ref={field.list}
          className="bg-background flex-1"
          onScrollBeginDrag={closeOpenRow}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          data={rows}
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={7}
          keyExtractor={itemKey}
          contentInsetAdjustmentBehavior="automatic"
          scrollEventThrottle={32}
          onScroll={onScroll}
          scrollsToTop={!selection.on}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} />
          }
          ListHeaderComponent={
            <>
              <ShowHeader
                show={current}
                problem={problem}
                onUnfollow={() => confirmUnsubscribe(current.title)}
                episodes={episodes.data}
                barHeight={barHeight}
                onTitleBottom={onTitleBottom}
              />
              <ShowSearchField
                term={term}
                onTerm={setTerm}
                {...field.fieldProps}
              />
              <SectionHeader title={searching ? "Best matches" : "Episodes"} />
            </>
          }
          ListEmptyComponent={
            episodes.loading || (searching && found.searching) ? (
              <RowsSkeleton place="page" episodes />
            ) : (
              // The list has no safe padding of its own (the header needs the whole width), so
              // the notes bring it: on the closed iPhone Duo they stay clear of the button strip.
              <View className="px-safe">
                {searching ? (
                  <EmptyState
                    icon={SearchX}
                    {...(found.error ? { tone: "error" as const } : {})}
                    title={
                      found.error ? "Search didn't work" : "No episodes found"
                    }
                    body={
                      found.error ??
                      "Titles, notes and the words said in this show's downloaded episodes are searched."
                    }
                  />
                ) : episodes.error ? (
                  <EmptyState
                    icon={CloudOff}
                    tone="error"
                    title="Couldn't read the episodes"
                    body={episodes.error}
                    action={{
                      label: "Try again",
                      onPress: () => void refresh(),
                    }}
                  />
                ) : filter !== "all" ? (
                  <EmptyState
                    icon={ListFilter}
                    title="No episodes match this filter"
                  />
                ) : (
                  <EmptyState
                    icon={Podcast}
                    title="No episodes yet"
                    body={
                      isLocalFeedUrl(current.feedUrl)
                        ? "Files you add appear here."
                        : "This feed has no episodes yet."
                    }
                  />
                )}
              </View>
            )
          }
          ListFooterComponent={field.footer}
          renderItem={renderItem}
          strictMode
          extraData={selection.selected}
        />
      )}
      {/* White clock and battery while the coloured header is under the bar. */}
      {statusBarOnWash({
        focused,
        hasData: Boolean(current),
        titleInBar,
      }) ? (
        <StatusBar style="light" verticalBarBehaviorIOS="automatic" />
      ) : null}
      <ScreenBar
        title={current ? current.title : "Podcast"}
        titleHidden={Boolean(current) && !titleInBar}
        right={
          current
            ? showBarItems({
                show: current,
                archivedCount: archivedCount(episodes.data ?? []),
                filter,
                onFilter: setFilter,
                onSelect: () => begin(),
                onSettings: () =>
                  pushOnce(router, settingsHref(segments, current.id)),
                onUnfollow: () => confirmUnsubscribe(current.title),
              })
            : undefined
        }
      />
      {selection.on ? (
        <SelectionBar
          selection={selection}
          episodes={
            searching
              ? found.results.map((hit) => hit.episode)
              : episodesInView(items)
          }
          shows={shows}
        />
      ) : null}
    </>
  )
}
