// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { CloudOff, Podcast } from "lucide-react-native"
import { useMemo } from "react"
import { FlatList, RefreshControl, View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { Podcasts } from "@/modules/podcasts/index"
import { type Show } from "@/modules/podcasts/library"
import {
  type LibraryLayout,
  type LibraryOrder,
  type LibraryView,
  badgeCount,
  showFacts,
  sortShows,
} from "@/modules/podcasts/libraryView"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { SEARCH_HREF, arrangeHref, showHref } from "@/modules/podcasts/routes"

import { EmptyState } from "./EmptyState"
import { GridSkeleton } from "./GridSkeleton"
import { SHOW_ROW, ShowCell, ShowRow } from "./LibraryShows"
import { ListHead } from "./ListHead"
import { ListPage } from "./ListPage"
import { InTheRoom, ListState, useFreeHeight } from "./ListState"
import { RowsSkeleton } from "./RowsSkeleton"
import { addAudioFiles } from "./addAudioFiles"
import { useShowActivity, useShows } from "./hooks"
import { useLibraryView } from "./useLibraryView"
import { useGridFrame, usePageFrame } from "./usePageFrame"
import { useRefreshShows } from "./useRefreshShows"

const LAYOUTS: { id: LibraryLayout; title: string }[] = [
  { id: "large", title: "Large Grid" },
  { id: "small", title: "Small Grid" },
  { id: "list", title: "List" },
]

const ORDERS: { id: LibraryOrder; title: string }[] = [
  { id: "name", title: "Name" },
  { id: "added", title: "Date Added" },
  { id: "newest", title: "Newest Episode" },
  { id: "own", title: "Your Order" },
]

/** The "…" menu's native items: Layout, Sort By, Add Audio Files and Arrange Shows. */
function menuItems(
  view: LibraryView,
  change: (patch: Partial<LibraryView>) => void,
  arrange: () => void,
  arranged: boolean,
) {
  return [
    <Stack.Toolbar.Menu key="layout" inline title="Layout">
      {LAYOUTS.map((layout) => (
        <Stack.Toolbar.MenuAction
          key={layout.id}
          isOn={view.layout === layout.id}
          onPress={() => change({ layout: layout.id })}
        >
          {layout.title}
        </Stack.Toolbar.MenuAction>
      ))}
    </Stack.Toolbar.Menu>,
    <Stack.Toolbar.Menu key="order" inline title="Sort By">
      {ORDERS.map((order) => (
        <Stack.Toolbar.MenuAction
          key={order.id}
          isOn={view.order === order.id}
          // "Your order" opens the arrange screen until the listener has placed shows once.
          onPress={() =>
            order.id === "own" && !arranged
              ? arrange()
              : change({ order: order.id })
          }
        >
          {order.title}
        </Stack.Toolbar.MenuAction>
      ))}
    </Stack.Toolbar.Menu>,
    <Stack.Toolbar.MenuAction
      key="add-files"
      icon="doc.badge.plus"
      onPress={() => void addAudioFiles()}
    >
      Add Audio Files
    </Stack.Toolbar.MenuAction>,
    <Stack.Toolbar.MenuAction
      key="arrange"
      icon="arrow.up.arrow.down"
      onPress={arrange}
    >
      Arrange Shows
    </Stack.Toolbar.MenuAction>,
  ]
}

/** A row of the grid goes by its first show. */
const rowKey = (row: Show[]) => row[0]!.id

/** Library's Shows: every show you follow, as covers with their names or as a list. */
export function PodcastsHome() {
  const router = useRouter()
  const segments = useSegments()
  const { view, change } = useLibraryView()
  const shows = useShows().data ?? []
  const arranged = shows.some((show) => show.ownPosition !== null)
  const openArrange = () => router.push(arrangeHref(segments))
  return (
    <ListPage
      source="shows"
      title="Shows"
      buttons={
        <Stack.Toolbar.Button
          icon="plus"
          accessibilityLabel="Find a podcast to add"
          onPress={() => router.navigate(SEARCH_HREF)}
        />
      }
      menu={view ? menuItems(view, change, openArrange, arranged) : []}
    >
      <ShowList />
    </ListPage>
  )
}

function ShowList() {
  const router = useRouter()
  const segments = useSegments()
  const { left, right } = usePageFrame()
  const room = useFreeHeight()
  const shows = useShows()
  const activity = useShowActivity()
  const { view } = useLibraryView()
  const { refreshing, problem: refreshProblem, refresh } = useRefreshShows()
  // The small covers stand as close as books do. The rows are laid out here, as one-column list
  // items, so a fold, an unfold or a new layout never remounts the list and its place stays.
  const gridKind = view?.layout === "small" ? "books" : "shows"
  const grid = useGridFrame(gridKind)
  const isList = view?.layout === "list"
  const columns = isList ? 1 : grid.columns

  // If the activity query fails, nothing is said about unplayed episodes and the newest-episode
  // order falls back to name.
  const found = activity.data
  const sorted = useMemo(
    () => (view ? sortShows(shows.data ?? [], view.order, found ?? {}) : []),
    [shows.data, view, found],
  )
  const rows = useMemo(() => chunkRows(sorted, columns), [sorted, columns])
  const waiting = (show: Show) => badgeCount(found?.[show.id], show.addedAt)

  if (Podcasts === null) {
    return (
      <ListState title="Shows">
        <EmptyState
          icon={Podcast}
          title="Podcasts Need the iOS App"
          body="This version of the app can’t read podcast feeds."
        />
      </ListState>
    )
  }
  if (shows.loading || view === null) {
    return (
      <ListState title="Shows">
        {isList ? (
          <RowsSkeleton {...SHOW_ROW} />
        ) : (
          <GridSkeleton kind={gridKind} />
        )}
      </ListState>
    )
  }
  if (shows.error) {
    return (
      <ListState title="Shows">
        <EmptyState
          icon={CloudOff}
          tone="error"
          title="Your Shows Couldn’t Be Read"
          body={shows.error}
          action={{ label: "Try Again", onPress: () => void refresh() }}
        />
      </ListState>
    )
  }
  return (
    <FlatList<Show[]>
      className="bg-background flex-1"
      data={rows}
      keyExtractor={rowKey}
      // The page slides in with the covers of its first screen. A row of the grid has several, and
      // ten rows of them were up to forty covers, drawn before anything moved.
      initialNumToRender={isList ? 10 : 4}
      maxToRenderPerBatch={isList ? 10 : 3}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ minHeight: room, paddingBottom: 24 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} />
      }
      ListHeaderComponent={
        <View
          style={{
            paddingLeft: left,
            paddingRight: right,
            // The head keeps 8 free by itself, which is enough over rows with air of their own.
            paddingBottom: isList ? 0 : SPACE.underFacts - 8,
          }}
        >
          <ListHead
            title="Shows"
            facts={showFacts(
              sorted.length,
              sorted.reduce((sum, show) => sum + waiting(show), 0),
            )}
          >
            {refreshProblem ? (
              <Text
                variant="second"
                className="text-destructive pt-1"
                accessibilityRole="alert"
              >
                {refreshProblem}
              </Text>
            ) : null}
          </ListHead>
        </View>
      }
      ListEmptyComponent={
        <InTheRoom>
          <EmptyState
            icon={Podcast}
            title="No Shows Yet"
            body="Search for a show, or paste its RSS or Apple Podcasts link."
            action={{
              label: "Find a Show",
              onPress: () => router.navigate(SEARCH_HREF),
            }}
          />
        </InTheRoom>
      }
      renderItem={({ item: row }) => {
        const cells = row.map((show) => {
          const props = {
            show,
            count: waiting(show),
            href: showHref(segments, show.id),
          }
          return isList ? (
            <ShowRow key={show.id} {...props} />
          ) : (
            <ShowCell key={show.id} {...props} size={grid.cell} />
          )
        })
        return isList ? (
          <View style={{ paddingLeft: left, paddingRight: right }}>
            {cells}
          </View>
        ) : (
          <View style={{ paddingBottom: SPACE.gridRows }}>
            <GridRow grid={grid}>{cells}</GridRow>
          </View>
        )
      }}
    />
  )
}
