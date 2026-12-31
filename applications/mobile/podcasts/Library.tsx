// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { Podcast } from "lucide-react-native"
import { useMemo } from "react"
import { Alert, FlatList, View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { Halves, useStandingFold } from "@/apple-look/Halves"
import { PageTitle } from "@/apple-look/PageTitle"
import { SWITCH_AIR } from "@/apple-look/SectionSwitch"
import { SPACE } from "@/apple-look/look"
import { type Show } from "@/modules/podcasts/library"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { type RecentShow } from "@/modules/podcasts/rooms"
import {
  SEARCH_HREF,
  arrangeHref,
  pushOnce,
  showHref,
} from "@/modules/podcasts/routes"

import { EmptyState } from "./EmptyState"
import { GridSkeleton } from "./GridSkeleton"
import { LibraryHeading } from "./LibraryLinks"
import { LibraryPane, LibraryTop } from "./LibraryPane"
import { InTheRoom, useFreeHeight } from "./ListState"
import { RecentCell } from "./RecentlyUpdated"
import { ScreenBar } from "./ScreenBar"
import { addAudioFiles } from "./addAudioFiles"
import { useShows } from "./hooks"
import { useRecentShows } from "./useEpisodeLists"
import { NEW_PLAYLIST, useNewPlaylist } from "./useLibraryLinks"
import { useMinuteNow } from "./useMinuteNow"
import { useGridFrame } from "./usePageFrame"
import { useStatusBarStyle } from "./usePodcastsTheme"

type Cell = { show: Show; recent: RecentShow }

/** A row of the grid goes by its first show. */
const rowKey = (row: Cell[]) => row[0]!.show.id

/**
 * The Library tab: links to every list, the playlists, then "Recently Updated", the followed shows
 * by their newest episode. On the open phone the links stand in the left half and the shows in the
 * right one.
 */
export function Library() {
  const statusBarStyle = useStatusBarStyle()
  return (
    <>
      <Halves left={<LibraryPane />}>
        <LibraryPage />
      </Halves>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <LibraryBar />
    </>
  )
}

function LibraryPage() {
  const segments = useSegments()
  const halves = useStandingFold() !== null
  const room = useFreeHeight()
  const layout = useGridFrame("shows")
  const { columns, cell } = layout
  const shows = useShows().data
  const recent = useRecentShows().data
  const loading = !shows || !recent
  const grid = useMemo(() => {
    const byId = new Map((shows ?? []).map((show) => [show.id, show]))
    return (recent ?? []).flatMap((entry): Cell[] => {
      const show = byId.get(entry.showId)
      return show ? [{ show, recent: entry }] : []
    })
  }, [shows, recent])
  // The rows are laid out here, as one-column list items, so a fold or unfold changes the columns
  // without remounting the list.
  const rows = useMemo(() => chunkRows(grid, columns), [grid, columns])
  const now = useMinuteNow()
  return (
    <FlatList
      className="bg-background flex-1"
      data={rows}
      keyExtractor={rowKey}
      // In one column the links fill the first screen, so no row of covers is seen there; in the
      // right half of the open phone three are. The others come after the first picture.
      initialNumToRender={halves ? 3 : 1}
      maxToRenderPerBatch={3}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ minHeight: room, paddingBottom: 24 }}
      ListHeaderComponent={
        halves ? (
          // The covers begin on one line with the switch at the left.
          <View style={{ paddingBottom: SWITCH_AIR }}>
            <PageTitle account heading>
              Recently Updated
            </PageTitle>
          </View>
        ) : (
          <>
            <PageTitle account>Library</PageTitle>
            <LibraryTop />
            {rows.length > 0 ? (
              <LibraryHeading title="Recently Updated" covers />
            ) : null}
          </>
        )
      }
      // In one column the links are there and say enough.
      ListEmptyComponent={
        halves ? (
          <InTheRoom>{loading ? <GridSkeleton /> : <NoShows />}</InTheRoom>
        ) : undefined
      }
      renderItem={({ item: row }) => (
        <View style={{ marginBottom: SPACE.gridRows }}>
          <GridRow grid={layout}>
            {row.map(({ show, recent: entry }) => (
              <RecentCell
                key={show.id}
                show={show}
                recent={entry}
                size={cell}
                now={now}
                href={showHref(segments, show.id)}
              />
            ))}
          </GridRow>
        </View>
      )}
    />
  )
}

function NoShows() {
  const router = useRouter()
  return (
    <EmptyState
      icon={Podcast}
      title="No Shows Yet"
      body="The shows you follow stand here, the one with the newest episode first."
      action={{
        label: "Find a Show",
        onPress: () => router.navigate(SEARCH_HREF),
      }}
    />
  )
}

/** "Library", the account, and a menu with what has no place on the page. */
function LibraryBar() {
  const router = useRouter()
  const segments = useSegments()
  const newPlaylist = useNewPlaylist()
  const shows = useShows().data
  function arrange() {
    if ((shows ?? []).length === 0) {
      Alert.alert("No Shows Yet", "Follow a show first, then arrange them.")
      return
    }
    pushOnce(router, arrangeHref(segments))
  }
  return (
    <ScreenBar
      large
      account
      title="Library"
      right={
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          <Stack.Toolbar.Menu inline title="New Playlist">
            {NEW_PLAYLIST.map(({ id, title, icon }) => (
              <Stack.Toolbar.MenuAction
                key={id}
                icon={icon}
                onPress={() => newPlaylist(id)}
              >
                {title}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
          <Stack.Toolbar.MenuAction
            icon="doc.badge.plus"
            onPress={() => void addAudioFiles()}
          >
            Add Audio Files
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            icon="arrow.up.arrow.down"
            onPress={arrange}
          >
            Arrange Shows
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      }
    />
  )
}
