// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CloudOff, Download, Trash2 } from "lucide-react-native"
import { memo, useCallback, useMemo } from "react"
import { FlatList, Pressable } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { adsStatus, withAds } from "@/modules/podcasts/ads"
import {
  downloadLook,
  formatStorage,
  sortDownloads,
} from "@/modules/podcasts/downloads"
import { dateWords } from "@/modules/podcasts/episodeRowLook"
import { type DownloadInfo } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { downloadFacts } from "@/modules/podcasts/playlistLook"
import { withTranscript } from "@/modules/podcasts/transcripts"

import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { ListHead } from "./ListHead"
import { type Beside, ListPage } from "./ListPage"
import { OrderRowLook } from "./RowLook"
import { RowsSkeleton } from "./RowsSkeleton"
import { SFIcon } from "./SFIcon"
import { useEpisodesByIds } from "./hooks"
import { playAll } from "./playAll"
import { useAdsInfo } from "./useAds"
import {
  confirmDelete,
  useDownloadMap,
  useDownloadsLoaded,
  useStorageUsed,
} from "./useDownloads"
import { usePageFrame } from "./usePageFrame"
import { useShowMap } from "./useShowMap"
import { useStandingList } from "./useStandingList"
import { closeOpenRow } from "./useSwipeRow"
import { useTranscript } from "./useTranscripts"

/**
 * The Downloaded page: what is on the phone and how much room it takes, then the downloaded and
 * still-moving episodes, newest first. Each row's menu deletes the download.
 */
export function Downloads({ beside }: { beside?: Beside }) {
  const list = <DownloadList beside={beside} />
  return beside ? (
    list
  ) : (
    <ListPage source="downloads" title="Downloaded">
      {list}
    </ListPage>
  )
}

function DownloadList({ beside }: { beside: Beside | undefined }) {
  const { left, right } = usePageFrame()
  const map = useDownloadMap()
  const storage = useStorageUsed()
  const loaded = useDownloadsLoaded()
  const list = useMemo(() => sortDownloads(Object.values(map)), [map])
  const ids = useMemo(() => list.map((info) => info.episodeId), [list])
  const episodes = useEpisodesByIds(ids)
  const showById = useShowMap()
  const byId = useMemo(
    () =>
      new Map((episodes.data ?? []).map((episode) => [episode.id, episode])),
    [episodes.data],
  )
  const { chosen, onChoose } = beside ?? {}
  // Without the episodes every row would read as one that left the library.
  const rows = episodes.data ? list : []
  const place = useStandingList(
    "downloads",
    rows.length,
    ids.indexOf(chosen ?? ""),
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
        flexGrow: 1,
        paddingLeft: left,
        paddingRight: right,
        paddingBottom: 24,
      }}
      ListHeaderComponent={
        <ListHead
          title="Downloaded"
          facts={downloadFacts(
            list.length,
            storage ? formatStorage(storage) : "",
          )}
          onPlay={
            rows.some(({ state }) => state === "downloaded") ? play : undefined
          }
        />
      }
      ListEmptyComponent={
        !loaded ? undefined : episodes.loading && ids.length > 0 ? (
          <RowsSkeleton place="padded" />
        ) : episodes.error ? (
          <EmptyState
            icon={CloudOff}
            tone="error"
            title="Couldn't read your downloads"
            body={episodes.error}
          />
        ) : (
          <EmptyState
            icon={Download}
            title="No downloads yet"
            body="Tap the three dots on an episode and choose Download to keep it on your phone."
          />
        )
      }
      renderItem={renderItem}
    />
  )
}

/** What a download's line says after the date: how large it is, or how far it has come. */
function useDownloadLine(info: DownloadInfo): string {
  const transcript = useTranscript(info.episodeId)
  const ads = useAdsInfo(info.episodeId)
  const { status } = downloadLook(info, "")
  if (info.state !== "downloaded") return status
  // There is room for one more thing. What is known about the ads comes from the transcript.
  return transcript?.state === "done" && adsStatus(ads) !== ""
    ? withAds(status, ads)
    : withTranscript(status, transcript)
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
  const status = useDownloadLine(info)
  if (!episode || !show) return <LeftOver info={info} status={status} />
  return (
    <EpisodeRow
      size="order"
      episode={episode}
      show={show}
      from="downloads"
      chosen={chosen}
      {...(onChoose ? { onChoose } : {})}
      line={[dateWords(episode.publishedAt, Date.now()), status]
        .filter((part) => part !== "")
        .join(" · ")}
    />
  )
})

/** A download whose episode left the library. It still takes room, so it can be removed. */
function LeftOver({ info, status }: { info: DownloadInfo; status: string }) {
  const tone = useTone()
  const title = "An episode no longer in your library"
  return (
    <OrderRowLook
      uri={null}
      title={title}
      titleColor={tone.quiet}
      text={status}
      line
      end={
        <Pressable
          className="size-11 items-center justify-center active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel="Remove this download"
          onPress={() => confirmDelete({ id: info.episodeId, title })}
        >
          <SFIcon name="trash" fallback={Trash2} size={17} color={tone.quiet} />
        </Pressable>
      }
    />
  )
}
