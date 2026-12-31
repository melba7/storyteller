// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CloudOff, Download, Trash2 } from "lucide-react-native"
import { memo, useCallback, useMemo } from "react"
import { FlatList, Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { formatStorage, sortDownloads } from "@/modules/podcasts/downloads"
import { END_OUT, TEXT_ROW } from "@/modules/podcasts/episodeRowSize"
import { type DownloadInfo } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import {
  downloadFacts,
  downloadLine,
  downloadRows,
} from "@/modules/podcasts/playlistLook"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { ListHead } from "./ListHead"
import { type Beside, ListPage, useOwnEpisode } from "./ListPage"
import { TRY_AGAIN, useFreeHeight, useLatestAction } from "./ListState"
import { RowsSkeleton } from "./RowsSkeleton"
import { SFIcon } from "./SFIcon"
import { useEpisodesByIds, useShows } from "./hooks"
import { playAll } from "./playAll"
import {
  confirmDelete,
  useDownloadMap,
  useDownloadCount,
  useDownloadsLoaded,
  useStorageUsed,
} from "./useDownloads"
import { useMinuteNow } from "./useMinuteNow"
import { usePageFrame } from "./usePageFrame"
import { useShowMap } from "./useShowMap"
import { useStandingList } from "./useStandingList"
import { closeOpenRow } from "./useSwipeRow"

/**
 * The Downloaded page: what is on the phone and how much room it takes, then the downloaded and
 * still-moving episodes, newest first. A row's swipe to the left and its menu remove the download.
 */
export function Downloads({ beside }: { beside?: Beside }) {
  const map = useDownloadMap()
  const loaded = useDownloadsLoaded()
  const list = useMemo(() => sortDownloads(Object.values(map)), [map])
  const own = useOwnEpisode(list[0]?.episodeId)
  if (beside) return <DownloadList list={list} beside={beside} />
  return (
    <ListPage
      source="downloads"
      title="Downloaded"
      episode={own?.chosen ?? (loaded ? null : undefined)}
    >
      <DownloadList list={list} beside={own} />
    </ListPage>
  )
}

function DownloadList({
  list,
  beside,
}: {
  list: DownloadInfo[]
  beside: Beside | undefined
}) {
  const { left, right } = usePageFrame()
  const room = useFreeHeight()
  const storage = useStorageUsed()
  // The same number as on Library's row. One that failed is in the list and does not count.
  const count = useDownloadCount()
  const loaded = useDownloadsLoaded()
  const ids = useMemo(() => list.map((info) => info.episodeId), [list])
  const episodes = useEpisodesByIds(ids)
  const latest = useLatestAction()
  const showById = useShowMap()
  const byId = useMemo(
    () =>
      new Map((episodes.data ?? []).map((episode) => [episode.id, episode])),
    [episodes.data],
  )
  const { chosen, onChoose } = beside ?? {}
  // Without the episodes and the shows every row would read as one that left the library.
  const shows = useShows()
  const rows =
    episodes.data && shows.data
      ? downloadRows(list, byId, episodes.lookedFor)
      : []
  const problem = episodes.error ?? shows.error
  const place = useStandingList(
    "downloads",
    rows.length,
    rows.findIndex(({ episodeId }) => episodeId === chosen),
  )
  const renderItem = useCallback(
    ({ item }: { item: DownloadInfo }) => {
      const episode = byId.get(item.episodeId)
      return (
        <DownloadRow
          info={item}
          episode={episode}
          show={showById.get(episode?.showId ?? "")}
          chosen={item.episodeId === chosen}
          onChoose={onChoose}
        />
      )
    },
    [byId, showById, chosen, onChoose],
  )

  /** Plays what is all there, in the order of the page. */
  function play() {
    const entries = list.flatMap((info) => {
      const episode = byId.get(info.episodeId)
      return episode && info.state === "downloaded"
        ? [
            {
              episode,
              show: showById.get(episode.showId) ?? null,
              inLibrary: true,
            },
          ]
        : []
    })
    void playAll(entries)
  }

  return (
    <FlatList<DownloadInfo>
      className="bg-background flex-1"
      onScrollBeginDrag={closeOpenRow}
      data={rows}
      initialNumToRender={6}
      maxToRenderPerBatch={4}
      windowSize={7}
      keyExtractor={(info) => info.episodeId}
      contentInsetAdjustmentBehavior="automatic"
      {...place}
      contentContainerStyle={{
        minHeight: room,
        paddingLeft: left,
        paddingRight: right,
        paddingBottom: 24,
      }}
      ListHeaderComponent={
        <ListHead
          title="Downloaded"
          facts={downloadFacts(count, storage ? formatStorage(storage) : "")}
          onPlay={
            rows.some(({ state }) => state === "downloaded") ? play : undefined
          }
        />
      }
      ListEmptyComponent={
        !loaded ? undefined : (episodes.loading || shows.loading) &&
          ids.length > 0 ? (
          <RowsSkeleton place="padded" episodes />
        ) : problem ? (
          <EmptyState
            icon={CloudOff}
            tone="error"
            title="Your Downloads Couldn’t Be Read"
            body={problem}
            action={TRY_AGAIN}
          />
        ) : (
          <EmptyState
            icon={Download}
            title="No Downloads Yet"
            body="Hold an episode and choose Download to keep it on your phone."
            action={latest}
          />
        )
      }
      renderItem={renderItem}
    />
  )
}

const DownloadRow = memo(function DownloadRow({
  info,
  episode,
  show,
  chosen,
  onChoose,
}: {
  info: DownloadInfo
  episode: StoredEpisode | undefined
  show: Show | undefined
  chosen: boolean
  onChoose: ((episodeId: string) => void) | undefined
}) {
  const line = downloadLine(episode, info, useMinuteNow())
  if (!episode || !show) return <LeftOver info={info} status={line} />
  return (
    <EpisodeRow
      episode={episode}
      show={show}
      from="downloads"
      chosen={chosen}
      {...(onChoose ? { onChoose } : {})}
      line={line}
    />
  )
})

/** A download whose episode left the library. It still takes room, so it can be removed. */
function LeftOver({ info, status }: { info: DownloadInfo; status: string }) {
  const tone = useTone()
  const title = "An episode no longer in your library"
  return (
    <View
      className="flex-row items-center"
      style={{
        columnGap: TEXT_ROW.gap,
        paddingTop: TEXT_ROW.above,
        paddingBottom: TEXT_ROW.above,
        borderBottomWidth: 1,
        borderBottomColor: tone.line,
      }}
    >
      <View className="flex-1" accessible>
        <Text variant="date" style={{ color: tone.quiet }}>
          {status}
        </Text>
        <Text variant="rowTitle" style={{ color: tone.quiet }}>
          {title}
        </Text>
      </View>
      <Pressable
        className="size-11 items-center justify-center active:opacity-60"
        style={{ marginRight: -END_OUT }}
        accessibilityRole="button"
        accessibilityLabel="Remove this download"
        onPress={() => confirmDelete({ id: info.episodeId, title })}
      >
        <SFIcon name="trash" fallback={Trash2} size={17} color={tone.quiet} />
      </Pressable>
    </View>
  )
}
