// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import {
  Bookmark,
  CircleArrowDown,
  Clock,
  Flag,
  History,
  Layers,
  ListEnd,
  ListMusic,
  Radio,
} from "lucide-react-native"
import { useMemo } from "react"
import { Alert, FlatList, View } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { chunkRows, gridColumns } from "@/modules/podcasts/pageFrame"
import { episodeCount } from "@/modules/podcasts/playlistLook"
import { type Playlist } from "@/modules/podcasts/playlists"
import {
  arrangeHref,
  bookmarksHref,
  downloadsHref,
  historyHref,
  latestHref,
  playlistEditHref,
  playlistHref,
  savedHref,
  showHref,
  showsHref,
  upNextHref,
  pushOnce,
} from "@/modules/podcasts/routes"

import { LibraryRow } from "./LibraryRow"
import { RecentCell, recentCellSize } from "./RecentlyUpdated"
import { ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { SectionMenuButton } from "./SectionMenu"
import { addAudioFiles } from "./addAudioFiles"
import { askNewPlaylist } from "./addToPlaylist"
import { useShows } from "./hooks"
import { useDownloadCount } from "./useDownloads"
import { useRecentShows, useStarred } from "./useEpisodeLists"
import { usePageFrame } from "./usePageFrame"
import { useItemCounts, usePlaylists } from "./usePlaylists"
import { useStatusBarStyle } from "./usePodcastsTheme"
import { useSmartCount } from "./useSmartCount"
import { useUpNext } from "./useUpNext"

/** One playlist as a row: a smart one is counted through its rules, a hand-filled one by its items. */
function PlaylistRow({
  playlist,
  itemCount,
  onPress,
}: {
  playlist: Playlist
  /** How many items a hand-filled playlist holds, read once for all the rows. */
  itemCount: number
  onPress: () => void
}) {
  const manual = playlist.kind === "manual"
  const smartCount = useSmartCount(manual ? null : playlist)
  const count = manual ? itemCount : smartCount
  return (
    <LibraryRow
      icon={manual ? ListMusic : Radio}
      title={playlist.title}
      count={count}
      label={
        count === undefined
          ? playlist.title
          : `${playlist.title}, ${episodeCount(count)}`
      }
      onPress={onPress}
    />
  )
}

/**
 * The Library tab: the rooms (Shows, Saved, Downloaded, Latest Episodes, Up Next), one row per
 * playlist, History and Bookmarks, then "Recently Updated", the followed shows by their newest
 * episode in a two-column grid. The "..." menu has New playlist, Add audio files and Arrange.
 */
export function Library() {
  const statusBarStyle = useStatusBarStyle()
  const router = useRouter()
  const segments = useSegments()
  const frame = usePageFrame()
  const shows = useShows()
  const recent = useRecentShows()
  const saved = useStarred()
  const downloadCount = useDownloadCount()
  const queue = useUpNext()
  const playlists = usePlaylists()
  const itemCounts = useItemCounts().data

  const showById = useMemo(
    () => new Map((shows.data ?? []).map((show) => [show.id, show])),
    [shows.data],
  )
  const grid = useMemo(
    () =>
      (recent.data ?? []).flatMap((entry) => {
        const show = showById.get(entry.showId)
        return show ? [{ show, entry }] : []
      }),
    [recent.data, showById],
  )
  // Two columns on a phone, four on a wide window. The rows are laid out here, as one-column
  // list items, so a fold or unfold changes the columns without remounting the list.
  const columns = gridColumns(2, frame.width)
  const size = recentCellSize(frame.width, columns)
  const rows = useMemo(() => chunkRows(grid, columns), [grid, columns])
  const now = Date.now()

  function newSmart() {
    pushOnce(router, playlistEditHref(segments, "new"))
  }
  function newManual() {
    askNewPlaylist((id) => pushOnce(router, playlistHref(segments, id)))
  }
  function arrangeFirst() {
    if ((shows.data ?? []).length === 0) {
      Alert.alert("No shows yet", "Follow a show first, then arrange them.")
      return
    }
    pushOnce(router, arrangeHref(segments))
  }

  const header = (
    <View>
      {/* The same switch as on Home, so Library looks like the rest of the app. */}
      <View className="pt-2 pb-3">
        <SectionSwitch current="podcasts" />
      </View>
      {/* The rooms in one card, as Settings groups its rows. */}
      <View className="px-safe-or-4 plus:px-safe-or-5">
        <View className="bg-secondary overflow-hidden rounded-3xl px-4">
          {/* Pushes the last row's line out of the card, where it is clipped. */}
          <View className="-mb-px">
            <LibraryRow
              icon={Layers}
              title="Shows"
              onPress={() => pushOnce(router, showsHref(segments))}
            />
            <LibraryRow
              icon={Bookmark}
              title="Saved"
              count={saved.data?.length || null}
              onPress={() => pushOnce(router, savedHref(segments))}
            />
            <LibraryRow
              icon={CircleArrowDown}
              title="Downloaded"
              count={downloadCount || null}
              onPress={() => pushOnce(router, downloadsHref(segments))}
            />
            <LibraryRow
              icon={Clock}
              title="Latest Episodes"
              onPress={() => pushOnce(router, latestHref(segments))}
            />
            <LibraryRow
              icon={ListEnd}
              title="Up Next"
              count={queue.length || null}
              onPress={() => pushOnce(router, upNextHref(segments))}
            />
            {(playlists.data ?? []).map((playlist) => (
              <PlaylistRow
                key={playlist.id}
                playlist={playlist}
                itemCount={itemCounts?.get(playlist.id) ?? 0}
                onPress={() =>
                  pushOnce(router, playlistHref(segments, playlist.id))
                }
              />
            ))}
            <LibraryRow
              icon={History}
              title="History"
              onPress={() => pushOnce(router, historyHref(segments))}
            />
            <LibraryRow
              icon={Flag}
              title="Bookmarks"
              onPress={() => pushOnce(router, bookmarksHref(segments))}
            />
          </View>
        </View>
      </View>
      {grid.length > 0 ? <SectionHeader title="Recently Updated" /> : null}
    </View>
  )

  return (
    <>
      <FlatList
        className="bg-background flex-1"
        data={rows}
        keyExtractor={(row) => row[0]!.show.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 24 }}
        ListHeaderComponent={header}
        renderItem={({ item: row }) => (
          <View
            style={{
              flexDirection: "row",
              gap: 12,
              paddingLeft: frame.left,
              paddingRight: frame.right,
              marginBottom: 20,
            }}
          >
            {row.map((item) => (
              <RecentCell
                key={item.show.id}
                show={item.show}
                recent={item.entry}
                size={size}
                now={now}
                href={showHref(segments, item.show.id)}
              />
            ))}
          </View>
        )}
      />
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar
        large
        account
        title="Library"
        left={
          <Stack.Toolbar.View>
            <SectionMenuButton current="podcasts" />
          </Stack.Toolbar.View>
        }
        right={
          <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
            <Stack.Toolbar.Menu inline title="New playlist">
              <Stack.Toolbar.MenuAction
                icon="wand.and.stars"
                onPress={newSmart}
              >
                Smart playlist, from rules
              </Stack.Toolbar.MenuAction>
              <Stack.Toolbar.MenuAction
                icon="music.note.list"
                onPress={newManual}
              >
                Playlist I fill myself
              </Stack.Toolbar.MenuAction>
            </Stack.Toolbar.Menu>
            <Stack.Toolbar.MenuAction
              icon="doc.badge.plus"
              onPress={() => void addAudioFiles()}
            >
              Add audio files
            </Stack.Toolbar.MenuAction>
            <Stack.Toolbar.MenuAction
              icon="arrow.up.arrow.down"
              onPress={arrangeFirst}
            >
              Arrange shows
            </Stack.Toolbar.MenuAction>
          </Stack.Toolbar.Menu>
        }
      />
    </>
  )
}
