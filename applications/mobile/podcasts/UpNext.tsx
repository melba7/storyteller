// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { ListEnd } from "lucide-react-native"
import { useMemo } from "react"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { useFontScale } from "@/apple-look/useFontScale"
import { Text } from "@/components/ui/text"
import { Podcasts, type UpNextItem } from "@/modules/podcasts/index"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"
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

import { ChosenGround } from "./ChosenGround"
import { DragList, type RowAction } from "./DragList"
import { EmptyState } from "./EmptyState"
import { takeOutOfUpNext } from "./EpisodeMenu"
import { EpisodeRow } from "./EpisodeRow"
import { ListHead } from "./ListHead"
import { type Beside, ListPage, useOwnEpisode } from "./ListPage"
import { ListState } from "./ListState"
import {
  QUEUE_TEXT_INSET,
  QueueRowContent,
  downloadChoice,
  playQueued,
  storedEpisode,
} from "./QueueRow"
import { QueueRowSwipe } from "./QueueRowSwipe"
import { ReadyLine } from "./ReadyBar"
import { RowsSkeleton } from "./RowsSkeleton"
import { pick } from "./haptics"
import { useEpisodesByIds } from "./hooks"
import { useDownloadStates } from "./useDownloads"
import { useUpNextShelf } from "./useHome"
import { useQueueSpeed } from "./useListenSpeed"
import { useReady } from "./useReady"
import { useShowMap } from "./useShowMap"
import { useDragPlace } from "./useStandingList"
import {
  confirmClear,
  moveQueued,
  moveToEnd,
  useUpNext,
  useUpNextLoaded,
} from "./useUpNext"

/**
 * The Up Next page (Home's "Up Next >" and Library's Up Next row): the episodes that play after
 * the current one, in order. Drag a row by its handle (or use VoiceOver's Move up and Move down)
 * to reorder; swipe right to download, left to remove, or hold a row for a menu. Tapping a row
 * opens the episode.
 */
export function UpNext({ beside }: { beside?: Beside }) {
  const queue = useUpNext()
  const loaded = useUpNextLoaded()
  const ids = useMemo(() => queue.map(({ id }) => id), [queue])
  const episodes = useEpisodesByIds(ids)
  // An episode of a show that is not followed has no page here.
  const own = useOwnEpisode(ids.find((id) => storedEpisode(episodes.data, id)))
  if (beside) return <QueueList beside={beside} />
  return (
    <ListPage
      source="up-next"
      title="Up Next"
      episode={own?.chosen ?? (loaded && !episodes.loading ? null : undefined)}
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
      <QueueList beside={own} />
    </ListPage>
  )
}

/** The page's head. The ride's line says a time, so the line over it does not say one as well. */
function QueueHead({ queue }: { queue: readonly UpNextItem[] }) {
  const speedOf = useQueueSpeed()
  const ready = useReady()
  const [first] = queue
  return (
    <ListHead
      title="Up Next"
      facts={upNextSummary(queue, speedOf, ready.timed)}
      words={
        first
          ? undefined
          : "Nothing queued. Swipe an episode to the right to play it next."
      }
      onPlay={first ? () => void playQueued(first) : undefined}
    >
      {first || ready.line !== "" ? (
        <ReadyLine ready={ready} variant="second" />
      ) : null}
    </ListHead>
  )
}

function QueueList({ beside }: { beside: Beside | undefined }) {
  const fontScale = useFontScale()
  const { ink, quiet, accent } = useTone()
  const colors = { ink, muted: quiet, tint: accent }
  const place = useDragPlace("up-next")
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
    if (beside) {
      beside.onChoose(id)
      return
    }
    // The page opens with this episode instead of a spinner, then reads it again.
    const episode = stored(id)
    if (episode) handOverEpisode(episode)
    pushOnce(router, episodeHref(segments, id, "up-next"))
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
    else if (name === "remove") takeOutOfUpNext(id)
    else if (name === "play") void playQueued(item)
    else if (name === "open") open(id)
    else if (name === "download") {
      downloadChoice(item, stateOf(id), stored(id))?.run()
    }
  }

  if (Podcasts === null) {
    return (
      <ListState title="Up Next">
        <EmptyState
          icon={ListEnd}
          title="Up Next Needs the iOS App"
          body="This version of the app can’t play podcasts."
        />
      </ListState>
    )
  }
  if (!loaded && queue.length === 0) {
    return (
      <ListState title="Up Next">
        <RowsSkeleton />
      </ListState>
    )
  }
  if (queue.length === 0 && shelf.length === 0) {
    return (
      <ListState title="Up Next">
        <EmptyState
          icon={ListEnd}
          title="Nothing in Up Next"
          body="Swipe an episode to the right to play it next."
          action={{
            label: "Find an Episode",
            onPress: () => router.navigate(SEARCH_HREF),
          }}
        />
      </ListState>
    )
  }
  return (
    <DragList
      scroll={place}
      header={<QueueHead queue={queue} />}
      footer={
        shelf.length > 0 ? (
          <View className="py-6">
            <Text variant="heading" className="pb-1">
              Next from Your Shows
            </Text>
            {shelf.map(({ episode }) => {
              const show = showById.get(episode.showId)
              return show ? (
                <EpisodeRow
                  key={episode.id}
                  artwork
                  episode={episode}
                  show={show}
                  from="up-next"
                  chosen={episode.id === beside?.chosen}
                  {...(beside ? { onChoose: beside.onChoose } : {})}
                />
              ) : null
            })}
          </View>
        ) : null
      }
      ids={ids}
      rowHeight={orderRowHeight(fontScale)}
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
        const episode = stored(id)
        return item ? (
          <ChosenGround chosen={id === beside?.chosen}>
            <QueueRowSwipe
              item={item}
              episode={episode}
              show={showById.get(item.showId ?? "")}
              // An episode that the library no longer has has no page to open.
              onOpen={episode ? () => open(id) : undefined}
            >
              <QueueRowContent
                item={item}
                episode={episode}
                speed={speedOf(item)}
                colors={colors}
              />
            </QueueRowSwipe>
          </ChosenGround>
        ) : null
      }}
    />
  )
}
