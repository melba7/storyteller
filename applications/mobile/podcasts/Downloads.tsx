// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { CloudOff, Download, Ellipsis } from "lucide-react-native"
import { memo, useCallback, useMemo } from "react"
import { FlatList, View } from "react-native"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Menu } from "@/components/ui/menu"
import { Text } from "@/components/ui/text"
import { withAds } from "@/modules/podcasts/ads"
import {
  downloadLook,
  formatStorage,
  sortDownloads,
} from "@/modules/podcasts/downloads"
import { dateWords } from "@/modules/podcasts/episodeRowLook"
import { type DownloadInfo } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { downloadFacts } from "@/modules/podcasts/playlistLook"
import { episodeHref, pushOnce } from "@/modules/podcasts/routes"
import { withTranscript } from "@/modules/podcasts/transcripts"

import { Artwork } from "./Artwork"
import { DownloadButton } from "./DownloadButton"
import { EmptyState } from "./EmptyState"
import { ListHead } from "./ListHead"
import { type Beside, ListPage } from "./ListPage"
import { PressableScale } from "./PressableScale"
import { RowsSkeleton } from "./RowsSkeleton"
import { useEpisodesByIds } from "./hooks"
import { playAll } from "./playAll"
import { useAdsInfo } from "./useAds"
import { useBigWords } from "./useBigWords"
import {
  confirmDelete,
  useDownloadMap,
  useDownloadsLoaded,
  useStorageUsed,
} from "./useDownloads"
import { usePageFrame } from "./usePageFrame"
import { useShowMap } from "./useShowMap"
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
  const renderItem = useCallback(
    ({ item }: { item: DownloadInfo }) => {
      const episode = byId.get(item.episodeId)
      return (
        <DownloadRow
          info={item}
          episode={episode}
          artwork={
            episode?.imageUrl ??
            showById.get(episode?.showId ?? "")?.imageUrl ??
            null
          }
          showTitle={showById.get(episode?.showId ?? "")?.title ?? ""}
        />
      )
    },
    [byId, showById],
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
      // Without the episodes every row would read as one that left the library.
      data={episodes.error ? [] : list}
      initialNumToRender={6}
      maxToRenderPerBatch={4}
      windowSize={7}
      keyExtractor={(info) => info.episodeId}
      contentInsetAdjustmentBehavior="automatic"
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
            list.some(({ state }) => state === "downloaded") && !episodes.error
              ? play
              : undefined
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
      extraData={beside?.chosen}
    />
  )
}

const DownloadRow = memo(function DownloadRow({
  info,
  episode,
  artwork,
  showTitle,
}: {
  info: DownloadInfo
  episode: StoredEpisode | undefined
  artwork: string | null
  showTitle: string
}) {
  const router = useRouter()
  const segments = useSegments()
  // A download whose episode left the library still shows, so it can be deleted.
  const title = episode?.title ?? "An episode no longer in your library"
  const look = downloadLook(info, title)
  const transcript = useTranscript(info.episodeId)
  const ads = useAdsInfo(info.episodeId)
  const bigWords = useBigWords()
  const details = [
    showTitle,
    episode ? dateWords(episode.publishedAt, Date.now()) : "",
    withAds(
      withTranscript(
        look.status,
        info.state === "downloaded" ? transcript : undefined,
      ),
      info.state === "downloaded" && transcript?.state === "done"
        ? ads
        : undefined,
    ),
  ]
    .filter((part) => part !== "")
    .join(" · ")
  const removable = { id: info.episodeId, title }
  return (
    <View className="border-border flex-row items-center gap-3 border-b py-3">
      <PressableScale
        size="row"
        className="active:bg-secondary flex-1 rounded-xl"
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${details}`}
        disabled={!episode}
        onPress={() => pushOnce(router, episodeHref(segments, info.episodeId))}
      >
        <View className="flex-row items-center gap-3">
          <Artwork uri={artwork} size={56} />
          <View className="flex-1 gap-1">
            <Text className="font-semibold" numberOfLines={2}>
              {title}
            </Text>
            <Text
              className="text-muted-foreground text-sm"
              numberOfLines={bigWords ? 3 : 2}
            >
              {details}
            </Text>
          </View>
        </View>
      </PressableScale>
      {episode ? <DownloadButton episode={episode} /> : null}
      {isLocalEpisodeId(info.episodeId) ? null : (
        <Menu
          actions={[
            {
              id: "delete",
              title:
                info.state === "downloaded"
                  ? "Delete download"
                  : "Remove download",
              attributes: { destructive: true },
              onPress: () => confirmDelete(removable),
            },
          ]}
        >
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={`More for ${title}`}
          >
            <Icon as={Ellipsis} size={22} className="text-muted-foreground" />
          </Button>
        </Menu>
      )}
    </View>
  )
})
