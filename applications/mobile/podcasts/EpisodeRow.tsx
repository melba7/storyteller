// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import { CircleCheck, Circle as EmptyCircle } from "lucide-react-native"
import { type ReactNode, memo, useMemo } from "react"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import {
  rowMeta,
  rowState,
  showsRowDownload,
} from "@/modules/podcasts/episodeLook"
import { dateLineParts, stripHtml } from "@/modules/podcasts/episodeRowLook"
import { CHOSEN, END_OUT, TEXT_ROW } from "@/modules/podcasts/episodeRowSize"
import { Podcasts } from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { spokenLength } from "@/modules/podcasts/lengths"
import {
  type Show,
  type StoredEpisode,
  formatEpisodeLength,
} from "@/modules/podcasts/library"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { type ListSource } from "@/modules/podcasts/listSource"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { HOLDS } from "@/modules/podcasts/ownSwipeView"
import { isPreviewId } from "@/modules/podcasts/preview"
import { episodeHref, pushOnce, timedPress } from "@/modules/podcasts/routes"
import { rowActions } from "@/modules/podcasts/rowSwipe"
import { sameRowProps } from "@/modules/podcasts/sameProps"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { Artwork } from "./Artwork"
import { DownloadButton } from "./DownloadButton"
import { EpisodePill } from "./EpisodeButtons"
import { EpisodeMenuButton, useEpisodeMenu } from "./EpisodeMenu"
import { EpisodeRowSwipe } from "./EpisodeRowSwipe"
import { useEpisodeStatus } from "./PlayButton"
import { DownloadSign, OrderRowLook, rowSigns } from "./RowLook"
import { SFIcon } from "./SFIcon"
import { pick, tap } from "./haptics"
import { openHeldMenu } from "./heldMenu"
import { useDownload } from "./useDownloads"
import { useEpisodeSpeed } from "./useListenSpeed"
import { type Selection } from "./useSelection"
import { useQueued } from "./useUpNext"

interface Props {
  episode: StoredEpisode
  show: Show
  /**
   * "text", for lists to choose from: the date, the title, some of the text and a picture. "order",
   * for lists in an order (Up Next, own playlists, Downloaded): a cover and two lines.
   */
  size?: "text" | "order"
  /** False in a preview, where the episode has no card because it isn't in the library. */
  openable?: boolean
  /** The episode a search result pointed at. */
  highlighted?: boolean
  /** Its episode stands in the other half of the open phone. */
  chosen?: boolean
  /** The list's multi-select. While it is on, a tap picks the row instead of opening it. */
  selection?: Selection
  /** Shows the episode's picture (or its show's) at the right; on by default. */
  artwork?: boolean
  /** The page the list is on (a show's), so the "…" menu leaves out going to it. */
  here?: { show?: boolean }
  /** The list it stands in, which the episode's page then shows beside it on the open phone. */
  from?: ListSource
  /** Shows the episode in the other half in place of opening its page. */
  onChoose?: (episodeId: string) => void
  /** The grey line of a row in an order; the date and the length when left out. */
  line?: string
  /** What stands at the right of a row in an order in place of its "…"; null for nothing. */
  end?: ReactNode
  /** The last row has no line under it. */
  last?: boolean
}

/** More text than four lines take is not given to the row: it would be measured for nothing. */
const NOTES_LENGTH = 400

/**
 * One episode on a list, the same everywhere: a tap opens it, holding it opens its menu, and its
 * two swipes are the first two entries of that menu. A played one has its title in grey, the one
 * that plays has it in the accent. It is memoized: it draws again only when its props hold other
 * data (see `sameRowProps`) or something it reads for itself changes (its download, its place in
 * Up Next, whether it plays).
 */
function EpisodeRowView({
  episode,
  show,
  size = "text",
  openable = true,
  highlighted = false,
  chosen = false,
  selection,
  artwork = true,
  here,
  from,
  onChoose,
  line,
  end,
  last = false,
}: Props) {
  const router = useRouter()
  const tone = useTone()
  const state = rowState(episode)
  const speed = useEpisodeSpeed(episode, show)
  const length = formatEpisodeLength(episode, speed, spokenLength)
  const queued = useQueued(episode.id)
  const downloadInfo = useDownload(episode.id)
  const going = useEpisodeStatus(episode.id) !== "idle"
  const menu = useEpisodeMenu(episode, show, { here, from, onChoose })
  const preview = isPreviewId(episode.id)
  // An added file's download is its only copy, and a preview episode has none.
  const download =
    preview || isLocalEpisodeId(episode.id) ? undefined : downloadInfo
  const played = state === "played"
  const picking = selection?.on === true
  const picked = picking && selection.selected.includes(episode.id)
  const dateParts = dateLineParts(episode, Date.now())
  const notes = useMemo(
    () => stripHtml(episode.notes).slice(0, NOTES_LENGTH),
    [episode.notes],
  )
  const meta = rowMeta({ state, length, queued, download })
  const saved = episode.starredAt !== null
  const video = episode.audioType?.startsWith("video") ?? false
  const titleColor = going ? tone.accent : played ? tone.quiet : tone.ink
  // Nothing plays without the native player, so nothing is queued or played either.
  const actions = Podcasts === null ? [] : rowActions(menu.layout)

  function open() {
    if (picking) {
      pick()
      selection.toggle(episode.id)
      return
    }
    tap()
    if (onChoose) {
      onChoose(episode.id)
      return
    }
    // The page opens with this episode instead of a spinner, then reads it again.
    handOverEpisode(episode)
    pushOnce(router, episodeHref(lastTabSegments(), episode.id, from))
  }

  const canOpen = openable || picking
  /** What the words say to VoiceOver. The buttons beside them speak for themselves. */
  const spoken = {
    accessible: true,
    accessibilityRole: picking ? ("checkbox" as const) : ("button" as const),
    accessibilityState: picking ? { checked: picked } : { selected: chosen },
    accessibilityLabel: [
      episode.title,
      ...(line === undefined ? dateParts : [line]),
      // "Played" is the first word of the date line.
      ...meta.spoken.filter((words) => words !== "Played"),
      saved ? "Saved" : "",
      video ? "Video" : "",
      going ? "Playing" : "",
    ]
      .filter((part) => part !== "")
      .join(", "),
    accessibilityActions: picking
      ? []
      : actions.map(({ id, title }) => ({ name: id, label: title })),
    onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) =>
      menu.select(event.nativeEvent.actionName),
  }
  const more =
    Podcasts === null ? null : (
      <EpisodeMenuButton menu={menu} title={episode.title} />
    )

  const body =
    size === "order" ? (
      <OrderRowLook
        uri={episode.imageUrl ?? show.imageUrl}
        title={episode.title}
        titleColor={titleColor}
        text={line ?? [...dateParts, length].filter(Boolean).join(" \u00b7 ")}
        sign={
          // On the Downloaded page every row would have it.
          from === "downloads" && download?.state === "downloaded" ? null : (
            <DownloadSign
              info={download}
              colors={{ muted: tone.quiet, tint: tone.accent }}
            />
          )
        }
        line={!last && !chosen}
        end={end === undefined && !picking ? more : end}
        spoken={spoken}
      />
    ) : (
      <View className="flex-1">
        <View
          className="flex-row"
          style={{ columnGap: TEXT_ROW.gap }}
          {...spoken}
        >
          <View className="flex-1">
            <DateLine
              signs={rowSigns({
                played,
                saved,
                downloaded: download?.state === "downloaded",
                video,
                color: tone.quiet,
              })}
              words={dateParts.join(" \u00b7 ")}
              queued={queued !== ""}
            />
            <Text
              variant="rowTitle"
              style={{ color: titleColor }}
              numberOfLines={TEXT_ROW.lines}
            >
              {episode.title}
              {notes === "" ? null : (
                <Text variant="second" style={{ color: tone.quiet }}>
                  {`\n${notes}`}
                </Text>
              )}
            </Text>
          </View>
          {artwork && saysMore(episode, show, here) ? (
            <View style={{ marginTop: TEXT_ROW.pictureDown }}>
              <Artwork
                uri={episode.imageUrl ?? show.imageUrl}
                size={TEXT_ROW.picture}
                className={
                  played && !going
                    ? "rounded-[5px] opacity-60"
                    : "rounded-[5px]"
                }
              />
            </View>
          ) : null}
        </View>
        <View
          className="flex-row items-center justify-between"
          style={{ marginTop: TEXT_ROW.overPill }}
          pointerEvents={picking ? "none" : "auto"}
        >
          <EpisodePill episode={episode} show={show} />
          {picking ? null : (
            // The buttons are 44 to touch and 29 high in the row; the "…" ends 4 before the edge.
            <View
              className="-my-2 flex-row items-center"
              style={{ marginRight: -END_OUT }}
            >
              {Podcasts !== null &&
              showsRowDownload(episode.id, downloadInfo?.state) ? (
                <DownloadButton episode={episode} size={44} quiet />
              ) : null}
              {more}
            </View>
          )}
        </View>
      </View>
    )

  const row = (
    <Pressable
      accessible={false}
      className="flex-row"
      style={[
        size === "order"
          ? null
          : {
              paddingTop: TEXT_ROW.above,
              paddingBottom: TEXT_ROW.below,
              borderBottomWidth: last ? 0 : 1,
              borderBottomColor: tone.line,
            },
        chosen || highlighted
          ? {
              marginHorizontal: -CHOSEN.margin,
              paddingHorizontal: CHOSEN.margin,
              borderRadius: CHOSEN.corner,
              borderBottomColor: "transparent",
              backgroundColor: tone.card,
            }
          : null,
      ]}
      disabled={!canOpen}
      onPress={timedPress(open)}
      {...(HOLDS || picking || Podcasts === null
        ? {}
        : {
            onLongPress: () =>
              openHeldMenu(episode.title, menu.layout, menu.select),
          })}
    >
      {picking ? (
        <View
          className={size === "order" ? "w-10 justify-center" : "w-10 pt-0.5"}
        >
          <SFIcon
            name={picked ? "checkmark.circle.fill" : "circle"}
            size={22}
            color={picked ? tone.accent : tone.quiet}
            fallback={picked ? CircleCheck : EmptyCircle}
          />
        </View>
      ) : null}
      {body}
    </Pressable>
  )
  if (actions.length === 0) return row
  return (
    <EpisodeRowSwipe
      actions={actions}
      enabled={!picking}
      onAction={(action) => menu.select(action.id)}
      hold={
        picking
          ? undefined
          : {
              entries: layoutEntries(menu.layout),
              onSelect: (id) => {
                if (id !== "open") menu.select(id)
                else if (openable) open()
              },
            }
      }
    >
      {row}
    </EpisodeRowSwipe>
  )
}

/** On its show's page an episode shows its picture only when it is not the show's own. */
function saysMore(
  episode: StoredEpisode,
  show: Show,
  here: { show?: boolean } | undefined,
): boolean {
  if (here?.show !== true) return true
  return episode.imageUrl !== null && episode.imageUrl !== show.imageUrl
}

/** The small line above the title: signs, "Played", the date, season and episode, "Up Next". */
function DateLine({
  signs,
  words,
  queued,
}: {
  signs: ReactNode
  words: string
  queued: boolean
}) {
  const tone = useTone()
  const text = (
    <Text
      variant="date"
      className="shrink"
      style={{ color: tone.quiet }}
      numberOfLines={1}
    >
      {words}
      {queued ? (
        <Text variant="date" style={{ color: tone.accent }}>
          {words === "" ? "Up Next" : " \u00b7 Up Next"}
        </Text>
      ) : null}
    </Text>
  )
  if (signs === null) return text
  return (
    <View className="flex-row items-center gap-1">
      {signs}
      {text}
    </View>
  )
}

export const EpisodeRow = memo(EpisodeRowView, sameRowProps)
