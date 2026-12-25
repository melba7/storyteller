// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useMemo } from "react"
import { Alert, FlatList, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { PaneTitle } from "@/apple-look/PaneTitle"
import { SPACE } from "@/apple-look/look"
import { type Show } from "@/modules/podcasts/library"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { type RecentShow } from "@/modules/podcasts/rooms"
import { arrangeHref, pushOnce, showHref } from "@/modules/podcasts/routes"

import { LibraryPane, LibraryTop } from "./LibraryPane"
import { RecentCell } from "./RecentlyUpdated"
import { ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { addAudioFiles } from "./addAudioFiles"
import { useShows } from "./hooks"
import { useRecentShows } from "./useEpisodeLists"
import { NEW_PLAYLIST, useNewPlaylist } from "./useLibraryLinks"
import { useShowGrid } from "./usePageRoom"
import { useStatusBarStyle } from "./usePodcastsTheme"

type Cell = { show: Show; recent: RecentShow }

/** A row of the grid goes by its first show. */
const rowKey = (row: Cell[]) => row[0]!.show.id

/**
 * The Library tab: links to every list, then "Recently Updated", the followed shows by their newest
 * episode. On the open phone the links stand in the left half and the shows in the right one.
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
  const { columns, gap, cell, left, right } = useShowGrid()
  const shows = useShows().data
  const recent = useRecentShows().data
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
  const now = Date.now()
  return (
    <FlatList
      className="bg-background flex-1"
      data={rows}
      keyExtractor={rowKey}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: 24 }}
      ListHeaderComponent={
        halves ? (
          <View style={{ paddingBottom: SPACE.underHeading }}>
            {rows.length > 0 ? <PaneTitle>Recently Updated</PaneTitle> : null}
          </View>
        ) : (
          <>
            <LibraryTop />
            {rows.length > 0 ? (
              <SectionHeader title="Recently Updated" />
            ) : null}
          </>
        )
      }
      renderItem={({ item: row }) => (
        <View
          className="flex-row"
          style={{
            gap,
            paddingLeft: left,
            paddingRight: right,
            marginBottom: SPACE.gridRows,
          }}
        >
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
        </View>
      )}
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
      Alert.alert("No shows yet", "Follow a show first, then arrange them.")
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
          <Stack.Toolbar.Menu inline title="New playlist">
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
            Add audio files
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            icon="arrow.up.arrow.down"
            onPress={arrange}
          >
            Arrange shows
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      }
    />
  )
}
