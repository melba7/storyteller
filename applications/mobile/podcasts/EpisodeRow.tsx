// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import {
  ArrowDownToLine,
  Bookmark,
  Check,
  Circle,
  CircleAlert,
  CircleCheck,
} from "lucide-react-native"
import { memo, useMemo } from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import {
  type RowMeta,
  rowMeta,
  rowState,
  showsRowDownload,
} from "@/modules/podcasts/episodeLook"
import { dateLineParts, stripHtml } from "@/modules/podcasts/episodeRowLook"
import { Podcasts } from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import {
  type Show,
  type StoredEpisode,
  formatEpisodeLength,
} from "@/modules/podcasts/library"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { isPreviewId } from "@/modules/podcasts/preview"
import { episodeHref, pushOnce } from "@/modules/podcasts/routes"
import { type SwipeSide, rowActions } from "@/modules/podcasts/rowSwipe"
import { sameRowProps } from "@/modules/podcasts/sameProps"

import { Artwork } from "./Artwork"
import { DownloadButton } from "./DownloadButton"
import { EpisodeMenu, playedAction } from "./EpisodeMenu"
import { EpisodeRowSwipe } from "./EpisodeRowSwipe"
import { PlayCapsule, ProgressRing } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import { useDownload } from "./useDownloads"
import { useEpisodeSpeed } from "./useListenSpeed"
import { type Selection } from "./useSelection"
import { addToUpNext, useQueued } from "./useUpNext"

/** The small glyph at the start of the meta line: a download's state, or the played check. */
function MetaGlyph({ meta }: { meta: RowMeta }) {
  const primary = useCSSVariable("--color-primary") as string
  switch (meta.glyph) {
    case "none":
      return null
    case "played": // The capsule says "Played".
      return null
    case "downloaded":
      return (
        <Icon as={CircleCheck} size={16} className="text-muted-foreground" />
      )
    case "failed":
      return <Icon as={CircleAlert} size={14} className="text-destructive" />
    case "downloading":
      return meta.fraction === null ? (
        <Icon as={ArrowDownToLine} size={14} className="text-primary" />
      ) : (
        <View style={{ width: 14, height: 14 }}>
          <ProgressRing fraction={meta.fraction} size={14} color={primary} />
        </View>
      )
  }
}

const ARTWORK = 96

/**
 * One episode on a list, Apple's way: a grey date line (with the season and episode, "Played"
 * and "Up Next" when they apply), the title in bold, a grey description, the artwork at the
 * right, and a bottom row with the play capsule, a download button (or the mark of a finished download) and
 * the "..." menu. A
 * played episode's title is muted. A swipe to the right plays it next, one to the left marks it
 * played or unplayed; a long press starts multi-select. It is memoized: it draws again only when
 * its props hold other data (see `sameRowProps`) or something it reads for itself changes (its
 * download, its place in Up Next, whether it plays).
 */
function EpisodeRowView({
  episode,
  show,
  openable = true,
  highlighted = false,
  selection,
  artwork = true,
  here,
}: {
  episode: StoredEpisode
  show: Show
  /** False in a preview, where the episode has no card because it isn't in the library. */
  openable?: boolean
  /** The episode a search result pointed at. */
  highlighted?: boolean
  /** The list's multi-select. While it is on, a tap picks the row instead of opening it. */
  selection?: Selection
  /** Shows the episode's picture (or its show's) at the right; on by default. */
  artwork?: boolean
  /** The page the list is on (a show's), so the "..." menu leaves out going to it. */
  here?: { show?: boolean }
}) {
  const router = useRouter()
  const state = rowState(episode)
  const length = formatEpisodeLength(episode, useEpisodeSpeed(episode, show))
  const queued = useQueued(episode.id)
  // An added file's download is its only copy, and a preview episode has none.
  const downloadInfo = useDownload(episode.id)
  const download =
    isPreviewId(episode.id) || isLocalEpisodeId(episode.id)
      ? undefined
      : downloadInfo
  const meta = rowMeta({ state, length, queued, download })
  const played = state === "played"
  const canDownload =
    Podcasts !== null && showsRowDownload(episode.id, downloadInfo?.state)
  const picking = selection?.on === true
  const picked = picking && selection.selected.includes(episode.id)
  const dateParts = dateLineParts(episode, Date.now())
  const description = useMemo(() => stripHtml(episode.notes), [episode.notes])
  const spokenDate = dateParts.join(", ")
  // Nothing plays without the native player, so nothing is queued or played either.
  const actions =
    Podcasts === null
      ? []
      : rowActions({ played: episode.played, preview: isPreviewId(episode.id) })

  function act(side: SwipeSide) {
    if (side === "next") addToUpNext(episode, show, "next")
    else playedAction(episode).onPress()
  }

  const row = (
    <View
      className={`border-foreground/10 flex-row gap-3 border-b py-3 ${highlighted ? "bg-secondary rounded-xl px-2" : ""}`}
    >
      {picking ? (
        <View className="pt-1">
          <Icon
            as={picked ? Check : Circle}
            size={24}
            className={picked ? "text-primary" : "text-muted-foreground"}
          />
        </View>
      ) : null}
      <View className="flex-1 gap-2">
        <PressableScale
          size="row"
          haptic={picking ? "pick" : "tap"}
          className="active:bg-secondary rounded-xl"
          accessibilityRole={picking ? "checkbox" : "button"}
          accessibilityState={picking ? { checked: picked } : {}}
          accessibilityLabel={[
            episode.title,
            spokenDate,
            ...meta.spoken,
            episode.starredAt === null ? "" : "Saved",
          ]
            .filter((part) => part !== "")
            .join(", ")}
          accessibilityActions={
            picking
              ? []
              : actions.map(({ name, spoken }) => ({ name, label: spoken }))
          }
          onAccessibilityAction={(event) => {
            const { actionName } = event.nativeEvent
            if (actionName === "next" || actionName === "played") {
              act(actionName)
            }
          }}
          disabled={!openable && !picking}
          onPress={() => {
            if (picking) {
              selection.toggle(episode.id)
              return
            }
            // The page opens with this episode instead of a spinner, then reads it again.
            handOverEpisode(episode)
            pushOnce(router, episodeHref(lastTabSegments(), episode.id))
          }}
          onLongPress={
            selection && openable && !picking
              ? () => selection.begin(episode.id)
              : undefined
          }
        >
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <View className="flex-row items-center gap-1">
                {episode.starredAt === null ? null : (
                  <Icon
                    as={Bookmark}
                    size={12}
                    className="text-primary"
                    fill="currentColor"
                  />
                )}
                <Text
                  className="text-muted-foreground flex-shrink text-[15px] font-semibold"
                  numberOfLines={2}
                >
                  {dateParts.join(" \u00b7 ")}
                  {queued ? (
                    <Text className="text-primary text-[15px] font-semibold">
                      {dateParts.length > 0 ? " \u00b7 " : ""}Up Next
                    </Text>
                  ) : null}
                </Text>
              </View>
              <Text
                className={`text-[17px] leading-[22px] font-bold ${played ? "text-muted-foreground" : ""}`}
                numberOfLines={4}
              >
                {episode.title}
              </Text>
              {description ? (
                <Text
                  className="text-muted-foreground text-[15px] leading-5"
                  numberOfLines={2}
                >
                  {description}
                </Text>
              ) : null}
            </View>
            {artwork ? (
              <View style={{ opacity: played ? 0.6 : 1 }}>
                <Artwork
                  uri={episode.imageUrl ?? show.imageUrl}
                  size={ARTWORK}
                  className="rounded-lg"
                />
              </View>
            ) : null}
          </View>
        </PressableScale>
        {picking ? null : (
          <View className="flex-row items-center gap-3">
            <PlayCapsule episode={episode} show={show} />
            {/* The download button shows the state itself. */}
            {canDownload ? null : <MetaGlyph meta={meta} />}
            <View className="flex-1" />
            <View className="flex-row items-center">
              {canDownload ? (
                <DownloadButton episode={episode} size={44} quiet springy />
              ) : null}
              <EpisodeMenu
                episode={episode}
                show={show}
                {...(here ? { here } : {})}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  )
  if (actions.length === 0) return row
  return (
    <EpisodeRowSwipe actions={actions} enabled={!picking} onAction={act}>
      <View className="bg-background">{row}</View>
    </EpisodeRowSwipe>
  )
}

export const EpisodeRow = memo(EpisodeRowView, sameRowProps)
