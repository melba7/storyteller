// LOFI-FORK: the podcasts section's Up Next rows (see FORK.md).
//
// What the player's queue and the Up Next page share: the row's look (Apple's "Coming Up"), the
// episode's download entry, the menu a long press opens and playing a queued episode. The rules
// behind the words are in modules/podcasts/queueLook.ts.
import { useRouter } from "expo-router"
import {
  CircleAlert,
  CircleArrowDown,
  type LucideIcon,
  X,
} from "lucide-react-native"
import { ActionSheetIOS, Alert, Platform, View } from "react-native"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { getEpisode, getShow } from "@/modules/podcasts/db"
import { downloadFraction } from "@/modules/podcasts/downloads"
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
import { episodeHref, pushOnce } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { DOWNLOAD_TITLES } from "./EpisodeMenu"
import { ProgressRing } from "./PlayButton"
import { SFIcon } from "./SFIcon"
import { pick } from "./haptics"
import { pressDownload, useDownload } from "./useDownloads"
import { removeQueued } from "./useUpNext"

export const QUEUE_ROW_HEIGHT = 64
const ART = 48
/** Where a row's words start: the picture and the gap after it. The separators start there. */
export const QUEUE_TEXT_INSET = ART + 12
export const QUEUE_ACTION_WIDTH = 80

/** The stored episode of each queue item: undefined while being read, null when there is none. */
export function storedEpisode(
  episodes: readonly StoredEpisode[] | undefined,
  id: string,
): StoredEpisode | null | undefined {
  return episodes && (episodes.find((episode) => episode.id === id) ?? null)
}

/** The colours of a row: the sheet's in the player, the theme's on the Up Next page. */
export type QueueColors = { ink: string; muted: string; tint: string }

/** The download's state at the start of the grey line; nothing for an episode not downloaded. */
function DownloadGlyph({
  info,
  colors,
}: {
  info: DownloadInfo | undefined
  colors: QueueColors
}) {
  if (!info) return null
  if (info.state === "downloaded") {
    return (
      <SFIcon
        name="arrow.down.circle.fill"
        size={13}
        color={colors.muted}
        fallback={CircleArrowDown}
      />
    )
  }
  if (info.state === "failed") {
    return <Icon as={CircleAlert} size={13} color={colors.muted} />
  }
  return (
    <View style={{ width: 13, height: 13 }}>
      <ProgressRing
        fraction={downloadFraction(info) ?? 0}
        size={13}
        color={colors.tint}
      />
    </View>
  )
}

/** The picture, the title on one line and the grey line under it. */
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
  const info = useDownload(item.id)
  const line = queueMetaText(item, episode, speed, Date.now())
  return (
    <View className="flex-1 flex-row items-center gap-3">
      <Artwork
        uri={item.artworkUrl ?? null}
        size={ART}
        className="rounded-[6px]"
      />
      <View className="flex-1 gap-0.5">
        <Text
          className="text-[17px] leading-[22px] font-semibold"
          style={{ color: colors.ink }}
          numberOfLines={1}
          maxFontSizeMultiplier={1.5}
        >
          {item.title}
        </Text>
        <View className="flex-row items-center gap-1">
          <DownloadGlyph info={info} colors={colors} />
          <Text
            className="flex-shrink text-[15px] leading-5"
            style={{ color: colors.muted }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.5}
          >
            {line}
          </Text>
        </View>
      </View>
    </View>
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

/** The download button a swiped row shows beside Remove. */
export function DownloadSwipeButton({
  choice,
  title,
  onPress,
  colors,
}: {
  choice: DownloadChoice
  /** The episode's title, for VoiceOver. */
  title: string
  onPress: () => void
  /** The sheet's fill and ink; the theme's secondary button without them. */
  colors?: { fill: string; ink: string }
}) {
  return (
    <Button
      variant="secondary"
      className="bg-secondary h-full w-20 flex-col gap-1 rounded-none px-1"
      style={colors ? { backgroundColor: colors.fill } : undefined}
      accessibilityLabel={`${choice.title}, ${title}`}
      onPress={onPress}
    >
      <Icon
        as={choice.icon}
        size={20}
        {...(colors
          ? { color: colors.ink }
          : { className: "text-secondary-foreground" })}
      />
      <Text
        className="text-secondary-foreground text-center text-xs"
        style={colors ? { color: colors.ink } : undefined}
        numberOfLines={2}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.5}
      >
        {choice.title}
      </Text>
    </Button>
  )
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
    Alert.alert("Couldn't play the episode", readableError(cause))
  }
}

/** Opens a queued episode's page from the player, in the tab the listener was in. */
export function useLeavePlayerForEpisode(): (id: string) => void {
  const router = useRouter()
  return (id) => {
    const tab = lastTabSegments()[0]
    // Through the gate, as the player's own "go to show" does, so it knows the sheet went.
    closePlayer(router)
    pushOnce(router, episodeHref(tab ? [tab] : [], id))
  }
}

/**
 * The menu a long press on a queue row opens. iOS's action sheet, which works over the player's
 * sheet and leaves the row's own swipe and drag alone.
 */
export function openQueueMenu(
  item: UpNextItem,
  download: DownloadChoice | null,
  /** Left out for an episode the library has no page for. */
  openEpisode: (() => void) | undefined,
) {
  if (Platform.OS !== "ios") return
  const entries = [
    { title: "Play Now", run: () => void playQueued(item) },
    ...(download ? [download] : []),
    ...(openEpisode ? [{ title: "Go to Episode", run: openEpisode }] : []),
    {
      title: "Remove from Up Next",
      destructive: true,
      run: () => removeQueued(item.id),
    },
  ]
  pick()
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: item.title,
      options: [...entries.map((entry) => entry.title), "Cancel"],
      cancelButtonIndex: entries.length,
      destructiveButtonIndex: entries.flatMap((entry, index) =>
        "destructive" in entry && entry.destructive ? [index] : [],
      ),
    },
    (index) => entries[index]?.run(),
  )
}
