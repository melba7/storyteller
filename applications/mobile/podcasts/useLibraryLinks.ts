// LOFI-FORK: what Podcasts' Library links to (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import {
  Bookmark,
  CircleArrowDown,
  Clock,
  Flag,
  History,
  Layers,
  List,
  ListMusic,
  Plus,
  Radio,
} from "lucide-react-native"

import { episodeCount, playlistSymbol } from "@/modules/podcasts/playlistLook"
import {
  type PodcastHref,
  bookmarksHref,
  downloadsHref,
  historyHref,
  latestHref,
  playlistEditHref,
  playlistHref,
  pushOnce,
  savedHref,
  showsHref,
  upNextHref,
} from "@/modules/podcasts/routes"

import { type LibraryLink } from "./LibraryRow"
import { askNewPlaylist } from "./addToPlaylist"
import { useShows } from "./hooks"
import { useDownloadCount } from "./useDownloads"
import { useStarred } from "./useEpisodeLists"
import { useItemCounts, usePlaylists } from "./usePlaylists"
import { useSmartCounts } from "./useSmartCounts"
import { useUpNext } from "./useUpNext"

/** The two kinds of playlist, in the menu of "New Playlist" and in the page's "…". */
export const NEW_PLAYLIST = [
  {
    id: "smart",
    title: "Smart Playlist, from Rules",
    icon: "wand.and.stars",
  },
  { id: "own", title: "Playlist I Fill Myself", icon: "music.note.list" },
] as const

/** Opens the editor for a smart playlist, or asks for a name and opens the empty one. */
export function useNewPlaylist(): (kind: string) => void {
  const router = useRouter()
  const segments = useSegments()
  return (kind) => {
    if (kind === "smart") pushOnce(router, playlistEditHref(segments, "new"))
    else askNewPlaylist((id) => pushOnce(router, playlistHref(segments, id)))
  }
}

/**
 * The Library's links with their counts, in Mo's order. From Library's first page a link opens its
 * list. Beside a list on the open phone (`chosen` names it) a link takes that list's place, so Back
 * leads to Library in one step, and the chosen one does nothing.
 */
export function useLibraryLinks(chosen?: string): LibraryLink[] {
  const router = useRouter()
  const segments = useSegments()
  const shows = useShows().data
  const saved = useStarred().data
  const downloads = useDownloadCount()
  const queue = useUpNext()
  const playlists = usePlaylists().data
  const filled = useItemCounts().data
  const smart = useSmartCounts(playlists)
  const newPlaylist = useNewPlaylist()

  const opens = (id: string, href: string | PodcastHref) => ({
    id,
    onPress: () => {
      if (id === chosen) return
      const push = chosen === undefined ? router.push : router.replace
      pushOnce({ push }, href)
    },
  })
  return [
    {
      ...opens("shows", showsHref(segments)),
      symbol: { name: "square.stack", fallback: Layers },
      title: "Shows",
      count: shows?.length || null,
    },
    {
      ...opens("saved", savedHref(segments)),
      symbol: { name: "bookmark", fallback: Bookmark },
      title: "Saved",
      count: saved?.length || null,
    },
    {
      ...opens("downloads", downloadsHref(segments)),
      symbol: { name: "arrow.down.circle", fallback: CircleArrowDown },
      title: "Downloaded",
      count: downloads || null,
    },
    {
      ...opens("latest", latestHref(segments)),
      symbol: { name: "clock", fallback: Clock },
      title: "Latest Episodes",
    },
    {
      ...opens("up-next", upNextHref(segments)),
      symbol: { name: "list.bullet", fallback: List },
      title: "Up Next",
      count: queue.length || null,
    },
    ...(playlists ?? []).map((playlist) => {
      const own = playlist.kind === "manual"
      const count = own
        ? (filled?.get(playlist.id) ?? 0)
        : smart.get(playlist.id)
      return {
        ...opens(
          `playlist:${playlist.id}`,
          playlistHref(segments, playlist.id),
        ),
        symbol: {
          name: playlistSymbol(playlist),
          fallback: own ? ListMusic : Radio,
        },
        title: playlist.title,
        count: count || null,
        label:
          count === undefined
            ? playlist.title
            : `${playlist.title}, ${episodeCount(count)}`,
      }
    }),
    {
      id: "new-playlist",
      symbol: { name: "plus", fallback: Plus },
      title: "New Playlist",
      menu: { entries: [...NEW_PLAYLIST], onSelect: newPlaylist },
    },
    {
      ...opens("history", historyHref(segments)),
      symbol: { name: "arrow.counterclockwise", fallback: History },
      title: "History",
    },
    {
      ...opens("bookmarks", bookmarksHref(segments)),
      symbol: { name: "flag", fallback: Flag },
      title: "Bookmarks",
    },
  ]
}
