// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { ListEnd } from "lucide-react-native"
import { useMemo } from "react"
import { View, useWindowDimensions } from "react-native"

import { PaneTitle } from "@/apple-look/PaneTitle"
import { Text } from "@/components/ui/text"
import { Podcasts } from "@/modules/podcasts/index"
import { rowHeightFor } from "@/modules/podcasts/playerFrame"
import {
  queueDateWords,
  queueDownloadWords,
} from "@/modules/podcasts/queueLook"
import { SEARCH_HREF, episodeHref, pushOnce } from "@/modules/podcasts/routes"
import {
  moveBetween,
  outsideQueue,
  rowLabel,
  upNextSummary,
} from "@/modules/podcasts/upNext"

import { DragList, type RowAction } from "./DragList"
import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { ListHead } from "./ListHead"
import { type Beside, ListPage } from "./ListPage"
import {
  QUEUE_ROW_HEIGHT,
  QUEUE_TEXT_INSET,
  downloadChoice,
  playQueued,
  storedEpisode,
} from "./QueueRow"
import { ReadyBar } from "./ReadyBar"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar } from "./ScreenBar"
import { UpNextRow } from "./UpNextRow"
import { pick } from "./haptics"
import { useEpisodesByIds } from "./hooks"
import { useDownloadStates } from "./useDownloads"
import { useUpNextShelf } from "./useHome"
import { useQueueSpeed } from "./useListenSpeed"
import { useShowMap } from "./useShowMap"
import {
  confirmClear,
  moveQueued,
  moveToEnd,
  removeQueued,
  useUpNext,
  useUpNextLoaded,
} from "./useUpNext"

/**
 * The Up Next page (Home's "Up Next >" and Library's Up Next row): the episodes that play after the current one, in order. Drag a row by its
 * handle (or use VoiceOver's Move up and Move down) to reorder; swipe right for Play Next
 * and Play Last, left for Download and Remove, or hold a row for a menu. Tapping a row opens
 * the episode.
 */
export function UpNext({ beside }: { beside?: Beside }) {
  const queue = useUpNext()
  const list = <QueueList beside={beside} />
  if (beside) return list
  return (
    <ListPage
      source="up-next"
      title="Up Next"
      menu={
        queue.length > 0
          ? [
              <Stack.Toolbar.MenuAction
                key="clear"
                icon="trash"
                destructive
                onPress={() => confirmClear(queue.length)}
              >
                Clear Up Next
              </Stack.Toolbar.MenuAction>,
            ]
          : []
      }
    >
      {list}
    </ListPage>
  )
}

function QueueList({ beside }: { beside: Beside | undefined }) {
  const { fontScale } = useWindowDimensions()
  const queue = useUpNext()
  const speedOf = useQueueSpeed()
  const loaded = useUpNextLoaded()
  const byId = useMemo(
    () => new Map(queue.map((item) => [item.id, item])),
    [queue],
  )
  const ids = useMemo(() => queue.map((item) => item.id), [queue])
  const episodes = useEpisodesByIds(ids)
  const shelfAll = useUpNextShelf().data
  const shelf = useMemo(
    () => outsideQueue(shelfAll ?? [], queue),
    [shelfAll, queue],
  )
  const showById = useShowMap()
  const states = useDownloadStates(ids)
  const stateOf = (id: string) => states[ids.indexOf(id)]
  const stored = (id: string) => storedEpisode(episodes.data, id)
  const router = useRouter()
  const segments = useSegments()
  const open = (id: string) => {
    if (beside) beside.onChoose(id)
    else pushOnce(router, episodeHref(segments, id, "up-next"))
  }

  function actionsFor(id: string): RowAction[] {
    const item = byId.get(id)
    const download = item && downloadChoice(item, stateOf(id), stored(id))
    return [
      { name: "play", label: "Play now" },
      ...(stored(id) ? [{ name: "open", label: "Go to Episode" }] : []),
      { name: "playNext", label: "Play Next" },
      { name: "playLast", label: "Play Last" },
      ...(download ? [{ name: "download", label: download.title }] : []),
      { name: "remove", label: "Remove" },
    ]
  }

  function reorder(next: string[]) {
    const move = moveBetween(ids, next)
    if (move) moveQueued(move.from, move.to)
  }

  function act(id: string, name: string) {
    const item = byId.get(id)
    if (!item) return
    pick()
    if (name === "playNext") moveToEnd(item, "next")
    else if (name === "playLast") moveToEnd(item, "last")
    else if (name === "remove") removeQueued(id)
    else if (name === "play") void playQueued(item)
    else if (name === "open") open(id)
    else if (name === "download") {
      downloadChoice(item, stateOf(id), stored(id))?.run()
    }
  }

  if (Podcasts === null) {
    return (
      <BelowBar>
        <EmptyState
          icon={ListEnd}
          title="Up Next needs the iOS app"
          body="This version of the app can't play podcasts."
        />
      </BelowBar>
    )
  }
  if (!loaded && queue.length === 0) {
    return (
      <BelowBar>
        <PaneTitle>Up Next</PaneTitle>
        <RowsSkeleton />
      </BelowBar>
    )
  }
  if (queue.length === 0 && shelf.length === 0) {
    return (
      <BelowBar>
        <PaneTitle>Up Next</PaneTitle>
        <EmptyState
          icon={ListEnd}
          title="Nothing in Up Next"
          body="Swipe an episode to the right to play it next, or tap its three dots for more. The next episode then starts by itself when the current one ends."
          action={{
            label: "Find an episode",
            onPress: () => router.navigate(SEARCH_HREF),
          }}
        />
      </BelowBar>
    )
  }
  const [first] = queue
  return (
    <DragList
      header={
        <ListHead
          title="Up Next"
          facts={upNextSummary(queue, speedOf)}
          words={
            first
              ? undefined
              : "Nothing queued. Swipe an episode to the right to play it next, or tap its three dots."
          }
          onPlay={first ? () => void playQueued(first) : undefined}
        >
          <ReadyBar />
        </ListHead>
      }
      footer={
        shelf.length > 0 ? (
          <View className="py-6">
            <Text variant="heading">Next from Your Shows</Text>
            {shelf.map(({ episode }) => {
              const show = showById.get(episode.showId)
              return show ? (
                <EpisodeRow
                  key={episode.id}
                  artwork
                  episode={episode}
                  show={show}
                />
              ) : null
            })}
          </View>
        ) : null
      }
      ids={ids}
      rowHeight={rowHeightFor(QUEUE_ROW_HEIGHT, fontScale)}
      separatorInset={QUEUE_TEXT_INSET}
      onChange={reorder}
      onDrop={pick}
      label={(id, index, count) => {
        const item = byId.get(id)
        if (!item) return ""
        return rowLabel(item, index, count, speedOf(item), [
          queueDateWords(stored(id)?.publishedAt ?? null, Date.now()),
          queueDownloadWords(stateOf(id)),
        ])
      }}
      actions={actionsFor}
      onAction={act}
      renderContent={(id) => {
        const item = byId.get(id)
        return item ? (
          <UpNextRow
            item={item}
            speed={speedOf(item)}
            episode={stored(id)}
            download={downloadChoice(item, stateOf(id), stored(id))}
            onOpen={() => open(id)}
          />
        ) : null
      }}
    />
  )
}
