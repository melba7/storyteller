// LOFI-FORK: the podcasts section's Up Next rows (see FORK.md).
//
// What the player's queue and the Up Next page share: the row's look (Apple's "Coming Up"), the
// episode's download entry, the menu a long press opens and playing a queued episode. The rules
// behind the words are in modules/podcasts/queueLook.ts.
import { useRouter } from "expo-router"
import { CircleArrowDown, type LucideIcon, X } from "lucide-react-native"
import { Alert } from "react-native"

import { getEpisode, getShow } from "@/modules/podcasts/db"
import { ORDER_WORDS } from "@/modules/podcasts/episodeRowSize"
import {
  type DownloadInfo,
  Podcasts,
  type UpNextItem,
} from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { episodeFromQueueItem } from "@/modules/podcasts/playback"
import { closePlayer } from "@/modules/podcasts/playerGate"
import { player } from "@/modules/podcasts/playerInstance"
import {
  queueDownloadAction,
  queueDownloadTarget,
  queueMetaText,
} from "@/modules/podcasts/queueLook"
import { episodeHref, pushOnce, showHref } from "@/modules/podcasts/routes"

import { DownloadSign } from "./DownloadSign"
import { DOWNLOAD_TITLES } from "./EpisodeMenu"
import { OrderRowLook, type RowColors } from "./RowLook"
import { pressDownload, useDownload } from "./useDownloads"
import { useMinuteNow } from "./useMinuteNow"

/** Where a row's words start: the picture and the gap after it. The separators start there. */
export const QUEUE_TEXT_INSET = ORDER_WORDS

/** The stored episode of each queue item: undefined while being read, null when there is none. */
export function storedEpisode(
  episodes: readonly StoredEpisode[] | undefined,
  id: string,
): StoredEpisode | null | undefined {
  return episodes && (episodes.find((episode) => episode.id === id) ?? null)
}

/** The colours of a row: the sheet's in the player, the theme's on the Up Next page. */
export type QueueColors = RowColors

/** The picture, the title and the grey line under it, with the sign of the download at its end. */
export function QueueRowContent({
  item,
  episode,
  speed,
  colors,
}: {
  item: UpNextItem
  episode: StoredEpisode | null | undefined
  speed: number
  colors: QueueColors
}) {
  const download = useDownload(item.id)
  const now = useMinuteNow()
  return (
    <OrderRowLook
      uri={item.artworkUrl ?? null}
      title={item.title}
      text={queueMetaText(item, episode, speed, now)}
      sign={
        download ? (
          <DownloadSign info={download} colors={colors} inLine />
        ) : null
      }
      colors={colors}
    />
  )
}

export type DownloadChoice = {
  title: string
  icon: LucideIcon
  destructive: boolean
  run: () => void
}

/**
 * Download, Cancel Download or Remove Download for a queued episode, for the state its download
 * is in; null where there is nothing to do.
 */
export function downloadChoice(
  item: UpNextItem,
  state: DownloadInfo["state"] | undefined,
  episode: StoredEpisode | null | undefined,
): DownloadChoice | null {
  const action = Podcasts === null ? null : queueDownloadAction(item.id, state)
  if (action === null) return null
  return {
    title: DOWNLOAD_TITLES[action],
    icon: action === "delete" || action === "cancel" ? X : CircleArrowDown,
    destructive: action === "delete",
    run: () =>
      pressDownload(action, queueDownloadTarget(item, episode?.showId)),
  }
}

/** Plays a queued episode now; Swift takes it out of the queue as it starts. */
export async function playQueued(item: UpNextItem) {
  try {
    // A preview episode, or one of a show unfollowed since, plays from its queue item, the
    // way Swift plays it when Up Next moves on by itself.
    const episode = (await getEpisode(item.id)) ?? episodeFromQueueItem(item)
    const show = episode.showId ? await getShow(episode.showId) : null
    await player.playEpisode(episode, show)
  } catch (cause) {
    Alert.alert("The Episode Didn’t Start", readableError(cause))
  }
}

/** Opens a queued episode's page or its show's from the player, in the tab the listener was in. */
export function useLeavePlayer(): Record<
  "forEpisode" | "forShow",
  (id: string) => void
> {
  const router = useRouter()
  const leaveFor = (href: typeof showHref) => (id: string) => {
    // Through the gate, as the player's own "go to show" does, so it knows the sheet went.
    closePlayer(router)
    pushOnce(router, href(lastTabSegments(), id))
  }
  return { forEpisode: leaveFor(episodeHref), forShow: leaveFor(showHref) }
}
