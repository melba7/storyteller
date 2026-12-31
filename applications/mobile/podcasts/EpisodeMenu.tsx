// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import {
  Archive,
  Bookmark,
  CircleCheck,
  CircleMinus,
  Ellipsis,
  ListStart,
} from "lucide-react-native"
import { View } from "react-native"

import { showToast } from "@/apple-look/Toast"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { setStarred } from "@/modules/podcasts/dbEpisodes"
import {
  archiveEpisodes,
  unarchiveEpisodes,
} from "@/modules/podcasts/dbSettings"
import { downloadLook } from "@/modules/podcasts/downloads"
import {
  type MenuFacts,
  type MenuItem,
  type MenuLayout,
  downloadIcon,
  menuLayout,
  queuedLine,
  undoDownloads,
} from "@/modules/podcasts/episodeMenuModel"
import { type DownloadInfo, Podcasts } from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { type ListSource } from "@/modules/podcasts/listSource"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { openPlayer } from "@/modules/podcasts/playerGate"
import {
  markPlayed,
  player,
  usePlayerValue,
} from "@/modules/podcasts/playerInstance"
import { isPreviewId } from "@/modules/podcasts/preview"
import { episodeHref, showHref } from "@/modules/podcasts/routes"
import { episodeShare } from "@/modules/podcasts/share"

import { EpisodeMenuSurface } from "./EpisodeMenuSurface"
import { SFIcon } from "./SFIcon"
import { shareContent } from "./ShareButton"
import { chooseAndAddToPlaylist } from "./addToPlaylist"
import { localFileActions } from "./localFileActions"
import { isAutomatic, pressDownload, useDownloadState } from "./useDownloads"
import { addToUpNext, removeQueued, useQueued } from "./useUpNext"

export function archiveAction(episode: StoredEpisode) {
  const archived = episode.archived
  return {
    id: "archive",
    title: archived ? "Unarchive" : "Archive",
    onPress: () => {
      const done = archived
        ? unarchiveEpisodes([episode.id])
        : archiveEpisodes([episode.id])
      return done.catch((cause: unknown) =>
        console.warn("Couldn't change the episode's archive", cause),
      )
    },
  }
}

/** Takes an episode out of Up Next and says so, with the way back. */
export function takeOutOfUpNext(id: string) {
  showToast({
    text: "Removed from Up Next",
    symbol: { name: "minus.circle", fallback: CircleMinus },
    undo: removeQueued(id),
  })
}

/** Save or Unsave (the data is still `starredAt`), for an episode in the library. */
export function starAction(episode: StoredEpisode) {
  const starred = episode.starredAt !== null
  return {
    id: "star",
    title: starred ? "Unsave" : "Save",
    onPress: () => {
      setStarred([episode.id], !starred).catch((cause: unknown) =>
        console.warn("Couldn't change the episode's star", cause),
      )
    },
  }
}

/** Mark played or Mark unplayed, for an episode in the library. */
export function playedAction(episode: StoredEpisode) {
  return {
    id: "played",
    title: episode.played ? "Mark as Unplayed" : "Mark as Played",
    onPress: () => {
      markPlayed([episode.id], !episode.played).catch((cause: unknown) =>
        console.warn("Couldn't change the episode's played mark", cause),
      )
    },
  }
}

/** Apple's capitals for the download entry. */
export const DOWNLOAD_TITLES = {
  download: "Download",
  retry: "Download Again",
  cancel: "Cancel Download",
  delete: "Remove Download",
} as const

/**
 * Download, Cancel download, Download again or Remove download, for what the episode's
 * download is doing. Null where there is nothing to do: a preview episode, an added file
 * (its download is its only copy, so it is never removed from here) or no native module.
 */
export function downloadAction(
  episode: StoredEpisode,
  state: DownloadInfo["state"] | undefined,
) {
  if (
    Podcasts === null ||
    isPreviewId(episode.id) ||
    isLocalEpisodeId(episode.id)
  ) {
    return null
  }
  const info = state && { episodeId: episode.id, state, updatedAt: 0 }
  const look = downloadLook(info, episode.title)
  return {
    id: "download",
    title: DOWNLOAD_TITLES[look.action],
    icon: downloadIcon(look.action),
    destructive: look.action === "delete",
    action: look.action,
    onPress: () => pressDownload(look.action, episode),
  }
}

/** What an episode's menu shows and what its entries do. */
export type EpisodeMenuState = {
  layout: MenuLayout
  /** The download entry; null when there is nothing to download or remove. */
  download: MenuFacts["download"]
  /** Does what the entry says. */
  select: (id: string) => void
}

type Place = {
  /** The page this menu is on: its own "Go to" entry is left out. */
  here?: { episode?: boolean; show?: boolean } | undefined
  /** A row of Up Next: its menu starts with Download and Remove. */
  upNext?: boolean | undefined
  /** False for a queued episode that the library no longer has. */
  stored?: boolean | undefined
  /** A row of a playlist: takes it out, and may give back what puts it in again. */
  onRemove?: (() => void | (() => void)) | undefined
  /** The list the row stands in, so its episode's page can show the list beside it. */
  from?: ListSource | undefined
  /** Shows the episode in the other half in place of opening its page. */
  onChoose?: ((episodeId: string) => void) | undefined
}

/**
 * The one menu of an episode: what a long press on its row, the row's "…", the bars and the big
 * cards open. It starts with what the row's swipes do (`episodeMenuModel` has the order), and the
 * swipes themselves go through `select`. What an entry did is said in a short line at the bottom.
 */
export function useEpisodeMenu(
  episode: StoredEpisode,
  show: Show | null,
  { here, upNext = false, stored = true, onRemove, from, onChoose }: Place = {},
): EpisodeMenuState {
  const router = useRouter()
  const queued = useQueued(episode.id)
  const download = downloadAction(episode, useDownloadState(episode.id))
  const inPlayer = usePlayerValue((view) => view.episode?.id === episode.id)
  const local = isLocalEpisodeId(episode.id) ? localFileActions(episode) : []
  const extra: MenuItem[] = local.map((entry) => ({
    id: entry.id,
    title: entry.title,
    icon: entry.id === "rename" ? "pencil" : "trash",
    ...(entry.id === "delete-file" ? { destructive: true } : {}),
  }))
  const downloadEntry = download
    ? {
        title: download.title,
        destructive: download.destructive,
        icon: download.icon,
      }
    : null
  const layout = menuLayout({
    starred: episode.starredAt !== null,
    played: episode.played,
    archived: episode.archived,
    queued: queued !== "",
    preview: isPreviewId(episode.id) || !stored,
    transcript: inPlayer,
    inPlayer,
    upNext,
    playlist: onRemove !== undefined,
    downloads: from === "downloads",
    ...(here ? { here } : {}),
    download: downloadEntry,
    extra,
  })
  const isQueued = queued !== ""
  const handlers: Record<string, () => void> = {
    play: () => void player.playEpisode(episode, show),
    save: () => {
      starAction(episode).onPress()
      const saved = episode.starredAt === null
      showToast({
        text: saved ? "Saved" : "Removed from Saved",
        symbol: {
          name: saved ? "bookmark.fill" : "bookmark.slash",
          fallback: Bookmark,
        },
      })
    },
    share: () => void shareContent(() => episodeShare(episode, show)),
    next: () => queue("next"),
    last: () => queue("last"),
    "remove-queued": () => takeOutOfUpNext(episode.id),
    "remove-listed": () => {
      const undo = onRemove?.()
      showToast({
        text: "Removed from the Playlist",
        symbol: { name: "minus.circle", fallback: CircleMinus },
        ...(undo ? { undo } : {}),
      })
    },
    played: () => {
      playedAction(episode).onPress()
      showToast({
        text: episode.played ? "Marked as Unplayed" : "Marked as Played",
        symbol: { name: "checkmark.circle", fallback: CircleCheck },
        // The mark forgets the place and takes the episode out of Up Next, so only one that had
        // neither comes back as it was.
        ...(!episode.played && !(episode.positionSeconds > 0) && !isQueued
          ? { undo: playedAction({ ...episode, played: true }).onPress }
          : {}),
      })
    },
    episode: () => {
      if (onChoose) return onChoose(episode.id)
      handOverEpisode(episode)
      router.push(episodeHref(lastTabSegments(), episode.id, from))
    },
    show: () => router.push(showHref(lastTabSegments(), episode.showId)),
    transcript: () => {
      // Only offered for the episode the player has loaded, which has the transcript.
      openPlayer(router, "transcript")
    },
    playlist: () => void chooseAndAddToPlaylist(episode, show),
    archive: () => {
      const { archived } = episode
      const again = undoDownloads(archived, download?.action ?? null)
      const automatic = isAutomatic(episode.id)
      const done = archiveAction(episode).onPress()
      showToast({
        text: archived ? "Unarchived" : "Archived",
        symbol: { name: "archivebox", fallback: Archive },
        undo: () => {
          void done
            .then(archiveAction({ ...episode, archived: !archived }).onPress)
            .then(() => {
              if (again) pressDownload("download", episode, automatic)
            })
        },
      })
    },
    ...(download ? { download: download.onPress } : {}),
    ...Object.fromEntries(local.map((entry) => [entry.id, entry.onPress])),
  }

  function queue(place: "next" | "last") {
    addToUpNext(episode, show, place)
    showToast({
      text: queuedLine(place, isQueued),
      symbol: {
        name: "text.line.first.and.arrowtriangle.forward",
        fallback: ListStart,
      },
      upNext: true,
      // One that was queued already has only moved, and its old place is not known any more.
      ...(isQueued ? {} : { undo: () => removeQueued(episode.id) }),
    })
  }

  return {
    layout,
    download: downloadEntry,
    select: (id) => handlers[id]?.(),
  }
}

/** The "…" of a row or a card, 44 to touch. */
export function Ellipses({ tint }: { tint?: string | undefined }) {
  const { quiet } = useTone()
  return (
    <View
      className="items-center justify-center"
      style={{ width: BUTTON.touch, height: BUTTON.touch }}
    >
      <SFIcon
        name="ellipsis"
        size={17}
        color={tint ?? quiet}
        fallback={Ellipsis}
      />
    </View>
  )
}

/** The dots that open an episode's menu, for whoever has its state already (a row, a card). */
export function EpisodeMenuButton({
  menu,
  title,
  tint,
}: {
  menu: EpisodeMenuState
  title: string
  tint?: string | undefined
}) {
  return (
    <EpisodeMenuSurface
      layout={menu.layout}
      label={`More for ${title}`}
      tint={tint}
      onSelect={menu.select}
    >
      <Ellipses />
    </EpisodeMenuSurface>
  )
}

/**
 * The menu on an episode, opened by a tap (see `useEpisodeMenu`). Nothing where there is no native
 * player. `tint` colours it.
 */
export function EpisodeMenu({
  episode,
  show,
  tint,
  here,
}: {
  episode: StoredEpisode
  show: Show | null
  tint?: string
  /** The page this menu is on: its own "Go to" entry is left out. */
  here?: { episode?: boolean; show?: boolean }
}) {
  const menu = useEpisodeMenu(episode, show, { here })
  if (Podcasts === null) return null
  return <EpisodeMenuButton menu={menu} title={episode.title} tint={tint} />
}
