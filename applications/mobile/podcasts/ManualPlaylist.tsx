// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { ListMusic, ListStart } from "lucide-react-native"
import { useEffect, useRef, useState } from "react"
import { Alert } from "react-native"

import { showToast } from "@/apple-look/Toast"
import { useFontScale } from "@/apple-look/useFontScale"
import {
  deletePlaylist,
  saveItemOrder,
  savePlaylist,
} from "@/modules/podcasts/dbPlaylists"
import { ORDER_WORDS } from "@/modules/podcasts/episodeRowSize"
import { readableError } from "@/modules/podcasts/nativeError"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"
import { entryLabel, listFacts } from "@/modules/podcasts/playlistLook"
import { type Playlist } from "@/modules/podcasts/playlists"
import { tabBase } from "@/modules/podcasts/routes"
import { moveBetween } from "@/modules/podcasts/upNext"

import { DragList, type RowAction } from "./DragList"
import { EmptyState } from "./EmptyState"
import { ListHead } from "./ListHead"
import { type Beside, ListPage, useOwnEpisode } from "./ListPage"
import { ListState, TRY_AGAIN, useLatestAction } from "./ListState"
import { PlaylistEntryRow, takeOut } from "./PlaylistEntryRow"
import { RowsSkeleton } from "./RowsSkeleton"
import { useHeldWhileLeaving } from "./hooks"
import { playAll } from "./playAll"
import { useEntries } from "./usePlaylists"
import { useDragPlace } from "./useStandingList"
import { addToUpNext } from "./useUpNext"

const ACTIONS: RowAction[] = [
  { name: "next", label: "Play Next" },
  { name: "remove", label: "Remove" },
]

function tell(title: string, cause: unknown) {
  Alert.alert(title, readableError(cause))
}

/**
 * A playlist you fill by hand: its episodes in order, drag a row by its handle to move it,
 * swipe left to remove it, and Play. Rename and delete are in the menu.
 */
export function ManualPlaylist({
  playlist,
  leaving,
  onLeaving,
  beside,
}: {
  playlist: Playlist
  beside?: Beside | undefined
  /** True while this playlist is being deleted, so the page keeps its rows as it slides away. */
  leaving: boolean
  onLeaving: (leaving: boolean) => void
}) {
  const fontScale = useFontScale()
  const router = useRouter()
  const segments = useSegments()
  const entries = useHeldWhileLeaving(useEntries(playlist.id), leaving)
  const list = entries.data ?? []
  // The order shown while it is dragged, until the saved order catches up.
  const [order, setOrder] = useState<string[] | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const byId = new Map(list.map((entry) => [entry.episode.id, entry]))
  const savedIds = list.map((entry) => entry.episode.id)
  const ids = order ?? savedIds
  const place = useDragPlace(`playlist:${playlist.id}`)
  // An episode of a show that is not followed has no page here.
  const first = list.find(({ inLibrary }) => inLibrary)?.episode.id
  const own = useOwnEpisode(first)
  const latest = useLatestAction()
  // The save is done: the dragged order stays up until the list has been read again,
  // so the row doesn't jump back to its old place in between.
  const saved = useRef(false)
  useEffect(() => {
    if (!saved.current) return
    saved.current = false
    setOrder(null)
  }, [entries.data])

  // A drag still waiting to be saved is saved when the screen goes, not lost.
  const pending = useRef<string[] | null>(null)
  const playlistId = useRef(playlist.id)
  playlistId.current = playlist.id
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (pending.current) {
        saveItemOrder(playlistId.current, pending.current).catch(
          (cause: unknown) =>
            console.warn("Couldn't save the playlist's order", cause),
        )
      }
    },
    [],
  )

  function reorder(next: string[]) {
    if (!moveBetween(ids, next)) return
    setOrder(next)
    saved.current = false
    pending.current = next
    if (timer.current) clearTimeout(timer.current)
    // Saved once the finger rests, not at every row it passes.
    timer.current = setTimeout(() => {
      pending.current = null
      saveItemOrder(playlist.id, next).then(
        () => {
          // A newer drag still waiting keeps its order up until its own save.
          if (pending.current === null) saved.current = true
        },
        (cause: unknown) => {
          setOrder(null)
          tell("The Episode Couldn’t Be Moved", cause)
        },
      )
    }, 400)
  }

  function rename() {
    Alert.prompt(
      "Rename Playlist",
      undefined,
      (name?: string) => {
        const title = name?.trim() ?? ""
        if (title === "") return
        savePlaylist({ ...playlist, title }).catch((cause: unknown) =>
          tell("The Playlist Couldn’t Be Renamed", cause),
        )
      },
      "plain-text",
      playlist.title,
    )
  }

  function confirmDelete() {
    Alert.alert(
      `Delete ${playlist.title}?`,
      "Only the playlist goes. Your episodes stay.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            onLeaving(true)
            deletePlaylist(playlist.id).then(
              () => router.dismissTo(tabBase(segments)),
              (cause: unknown) => {
                onLeaving(false)
                tell("The Playlist Couldn’t Be Deleted", cause)
              },
            )
          },
        },
      ],
    )
  }

  const content = entries.loading ? (
    <ListState title={playlist.title}>
      <RowsSkeleton />
    </ListState>
  ) : list.length === 0 ? (
    <ListState title={playlist.title}>
      {entries.error ? (
        <EmptyState
          icon={ListMusic}
          tone="error"
          title="This Playlist Couldn’t Be Read"
          body={entries.error}
          action={TRY_AGAIN}
        />
      ) : (
        <EmptyState
          icon={ListMusic}
          title="Nothing in This Playlist Yet"
          body="Hold an episode and choose Add to Playlist."
          action={latest}
        />
      )}
    </ListState>
  ) : (
    <DragList
      scroll={place}
      header={
        <ListHead
          title={playlist.title}
          facts={listFacts(list.map(({ episode }) => episode))}
          onPlay={() => void playAll(list)}
        />
      }
      ids={ids}
      rowHeight={orderRowHeight(fontScale)}
      separatorInset={ORDER_WORDS}
      onChange={reorder}
      label={(id, index, count) => {
        const entry = byId.get(id)
        return entry ? entryLabel(entry, index, count, Date.now()) : ""
      }}
      actions={ACTIONS}
      onAction={(id, name) => {
        const entry = byId.get(id)
        if (!entry) return
        if (name === "remove") takeOut(playlist.id, entry, ids)
        if (name === "next") {
          addToUpNext(entry.episode, entry.show, "next")
          showToast({
            text: "Playing Next",
            symbol: {
              name: "text.line.first.and.arrowtriangle.forward",
              fallback: ListStart,
            },
          })
        }
      }}
      renderContent={(id) => {
        const entry = byId.get(id)
        return entry ? (
          <PlaylistEntryRow
            playlistId={playlist.id}
            entry={entry}
            beside={beside ?? own}
            onRemove={() => takeOut(playlist.id, entry, ids)}
          />
        ) : null
      }}
    />
  )
  if (beside) return content
  return (
    <ListPage
      source={`playlist:${playlist.id}`}
      title={playlist.title}
      episode={own?.chosen ?? (entries.loading ? undefined : null)}
      menu={[
        <Stack.Toolbar.MenuAction key="rename" icon="pencil" onPress={rename}>
          Rename
        </Stack.Toolbar.MenuAction>,
        <Stack.Toolbar.MenuAction
          key="delete"
          icon="trash"
          destructive
          onPress={confirmDelete}
        >
          Delete Playlist
        </Stack.Toolbar.MenuAction>,
      ]}
    >
      {content}
    </ListPage>
  )
}
