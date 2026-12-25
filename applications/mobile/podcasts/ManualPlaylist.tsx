// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { ListMusic } from "lucide-react-native"
import { useEffect, useRef, useState } from "react"
import { Alert, View, useWindowDimensions } from "react-native"
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable"

import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import {
  deletePlaylist,
  removeFromPlaylist,
  saveItemOrder,
  savePlaylist,
} from "@/modules/podcasts/dbPlaylists"
import { ORDER_ROW, ORDER_WORDS } from "@/modules/podcasts/episodeRowSize"
import { type PlaylistEntry } from "@/modules/podcasts/manualPlaylist"
import { readableError } from "@/modules/podcasts/nativeError"
import { rowHeightFor } from "@/modules/podcasts/playerFrame"
import {
  entryDetails,
  entryLabel,
  fourCovers,
  listFacts,
} from "@/modules/podcasts/playlistLook"
import { type Playlist } from "@/modules/podcasts/playlists"
import {
  episodeHref,
  latestHref,
  previewHref,
  tabBase,
  pushOnce,
} from "@/modules/podcasts/routes"
import { moveBetween } from "@/modules/podcasts/upNext"

import { DragList, type RowAction } from "./DragList"
import { EmptyState } from "./EmptyState"
import { ListHead } from "./ListHead"
import { type Beside, ListPage } from "./ListPage"
import { ListState } from "./ListState"
import { PlaylistCover } from "./PlaylistCover"
import { PressableScale } from "./PressableScale"
import { OrderRowLook } from "./RowLook"
import { RowsSkeleton } from "./RowsSkeleton"
import { useHeldWhileLeaving } from "./hooks"
import { playAll } from "./playAll"
import { useEntries } from "./usePlaylists"
import { useSwipeRow } from "./useSwipeRow"

const ACTIONS: RowAction[] = [{ name: "remove", label: "Remove" }]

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
  const { fontScale } = useWindowDimensions()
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
          tell("Couldn't move the episode", cause)
        },
      )
    }, 400)
  }

  function rename() {
    Alert.prompt(
      "Rename playlist",
      undefined,
      (name?: string) => {
        const title = name?.trim() ?? ""
        if (title === "") return
        savePlaylist({ ...playlist, title }).catch((cause: unknown) =>
          tell("Couldn't rename the playlist", cause),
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
                tell("Couldn't delete the playlist", cause)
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
          title="Couldn't load this playlist"
          body={entries.error}
        />
      ) : (
        <EmptyState
          icon={ListMusic}
          title="Nothing in this playlist yet"
          body="Tap the three dots on an episode and choose Add to Playlist."
          action={{
            label: "Latest Episodes",
            onPress: () => pushOnce(router, latestHref(segments)),
          }}
        />
      )}
    </ListState>
  ) : (
    <DragList
      header={
        <ListHead
          title={playlist.title}
          facts={listFacts(list.map(({ episode }) => episode))}
          picture={
            <PlaylistCover
              covers={fourCovers(
                list.map(
                  ({ episode, show }) => show?.imageUrl ?? episode.imageUrl,
                ),
              )}
            />
          }
          onPlay={() => void playAll(list)}
        />
      }
      ids={ids}
      rowHeight={rowHeightFor(ORDER_ROW.height, fontScale)}
      separatorInset={ORDER_WORDS}
      onChange={reorder}
      label={(id, index, count) => {
        const entry = byId.get(id)
        return entry ? entryLabel(entry, index, count) : ""
      }}
      actions={ACTIONS}
      onAction={(id, name) => {
        if (name === "remove") remove(playlist.id, id)
      }}
      renderContent={(id) => {
        const entry = byId.get(id)
        return entry ? (
          <EntryRow playlistId={playlist.id} entry={entry} beside={beside} />
        ) : null
      }}
    />
  )
  if (beside) return content
  return (
    <ListPage
      source={`playlist:${playlist.id}`}
      title={playlist.title}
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
          Delete playlist
        </Stack.Toolbar.MenuAction>,
      ]}
    >
      {content}
    </ListPage>
  )
}

function remove(playlistId: string, episodeId: string) {
  removeFromPlaylist(playlistId, episodeId).catch((cause: unknown) =>
    tell("Couldn't remove the episode", cause),
  )
}

function EntryRow({
  playlistId,
  entry,
  beside,
}: {
  playlistId: string
  entry: PlaylistEntry
  beside: Beside | undefined
}) {
  const router = useRouter()
  const segments = useSegments()
  const { ref, opened, closed } = useSwipeRow()
  const { episode, show } = entry
  const details = entryDetails(entry)

  function open() {
    if (entry.inLibrary) {
      if (beside) beside.onChoose(episode.id)
      else {
        const from = `playlist:${playlistId}` as const
        pushOnce(router, episodeHref(segments, episode.id, from))
      }
    } else if (show) {
      pushOnce(
        router,
        previewHref(segments, show.feedUrl, {
          guid: episode.guid,
          audioUrl: episode.audioUrl,
        }),
      )
    }
  }

  return (
    <Swipeable
      ref={ref}
      onSwipeableWillOpen={opened}
      onSwipeableWillClose={closed}
      renderRightActions={(
        _progress,
        _translation,
        methods: SwipeableMethods,
      ) => (
        <Button
          variant="destructive"
          className="h-full w-20 rounded-none px-1"
          accessibilityLabel={`Remove ${episode.title} from the playlist`}
          onPress={() => {
            methods.close()
            remove(playlistId, episode.id)
          }}
        >
          <Text variant="date">Remove</Text>
        </Button>
      )}
    >
      {/* Solid, so that Remove doesn't show through the row. */}
      <View className="bg-background h-full">
        <PressableScale
          size="row"
          className="h-full"
          style={{ flex: 1 }}
          accessibilityRole="button"
          accessibilityLabel={`${episode.title}. ${details}`}
          accessibilityState={{ selected: episode.id === beside?.chosen }}
          disabled={!entry.inLibrary && !show}
          onPress={open}
        >
          <OrderRowLook
            uri={episode.imageUrl ?? show?.imageUrl ?? null}
            title={episode.title}
            text={details}
          />
        </PressableScale>
      </View>
    </Swipeable>
  )
}
