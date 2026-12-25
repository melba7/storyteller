// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { Pause, Play, Plus } from "lucide-react-native"
import { useMemo } from "react"
import { View } from "react-native"

import { MainPill, RoundButton } from "@/apple-look/Buttons"
import { ToneProvider, useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { BUTTON } from "@/apple-look/look"
import { type Rgb, colorOf } from "@/apple-look/tone"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { Text } from "@/components/ui/text"
import {
  capsuleLook,
  showPlayTarget,
  stripHtml,
  updateFrequency,
} from "@/modules/podcasts/episodeRowLook"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import {
  HEAD_COLUMN,
  showBeside,
  showFacts,
  showTop,
} from "@/modules/podcasts/showPage"

import { PaneScroll } from "./PaneScroll"
import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { ShowBeside } from "./ShowBeside"
import { ShowPicture } from "./ShowPicture"
import { AdsNote, NewDownloads } from "./ShowSwitches"
import { ShowFacts, ShowWords } from "./ShowWords"
import { useEpisodeSpeed } from "./useListenSpeed"
import { usePageFrame } from "./usePageFrame"

interface Props {
  show: Show
  /** The page's colour, made from the cover. */
  page: Rgb
  problem: string | null
  /** For a show not in the library yet: the "+" follows. Also makes the pill say "Play". */
  onFollow?: () => void
  /** The follow is being saved. */
  busy?: boolean
  /** The show's episodes, for the pill and "Weekly". Null while they are read. */
  episodes?: readonly StoredEpisode[] | null | undefined
  /** Only the cover is known yet: quiet bars stand where the words will. */
  waiting?: boolean
  /** The height of the bar that the picture lies under. */
  barHeight: number
  /** It stands in the left half of the open phone, where the picture melts to the right too. */
  beside?: boolean
  /** The show's settings stand beside it, so nothing here leads to them. */
  inSettings?: boolean
  /**
   * Called with how far down the page (counted from where the bar ends) the head ends. In light
   * mode the clock is white over it and dark over the list.
   */
  onBottom?: (bottom: number) => void
}

/** Between the pill and the words, and between the words and the facts. */
const UNDER_PILL = 17
const UNDER_WORDS = 8
/** The colour goes on under the facts, down to the list. */
const UNDER_FACTS = 18
/** Words are no wider than this on the upright open phone. */
const WIDEST = 720

/** The white pill: Latest Episode, Resume or Play. Dim until there is an episode. */
function PlayPill({
  show,
  episodes,
  preview,
}: {
  show: Show
  episodes: readonly StoredEpisode[]
  preview: boolean
}) {
  const target = useMemo(() => showPlayTarget(episodes), [episodes])
  const status = useEpisodeStatus(target?.episode.id ?? "")
  const speed = useEpisodeSpeed({ id: target?.episode.id ?? "" }, show)
  const playing = status !== "idle"
  const left =
    target?.kind === "resume" ? capsuleLook(target.episode, speed) : null
  const label = playing
    ? "Pause"
    : preview
      ? "Play"
      : left
        ? left.label
          ? `Resume · ${left.label} left`
          : "Resume"
        : "Latest Episode"
  return (
    <View style={{ opacity: target ? 1 : 0.6, flexShrink: 1 }}>
      <MainPill
        label={label}
        symbol={
          playing
            ? { name: "pause.fill", fallback: Pause, filled: true }
            : { name: "play.fill", fallback: Play, filled: true }
        }
        accessibilityLabel={`${label}, ${show.title}`}
        disabled={!target}
        onPress={() =>
          target ? pressEpisode(target.episode, show, status) : undefined
        }
      />
    </View>
  )
}

/**
 * The top of a show's page, as in Apple's app: the cover from edge to edge, melting into the page's
 * colour, on it a white pill and a round button, then two lines about the show and the facts. The
 * show's name is in its cover, so it is only said, and written where a show has no cover. On a phone
 * on its side the cover stands whole at the left, with the name, the buttons and the words beside it.
 */
export function ShowHeader({
  show,
  page,
  problem,
  onFollow,
  busy = false,
  episodes = null,
  waiting = false,
  barHeight,
  beside = false,
  inSettings = false,
  onBottom,
}: Props) {
  const room = useWindowFrame()
  const atSide = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  const { left, right, width } = usePageFrame()
  const top = showTop(room)
  // A phone on its side has the whole cover at the left of all the rest.
  const place = showBeside(room, { height: barHeight, atSide })
  const column = place
    ? width - place.side - place.gap
    : Math.min(width, beside ? HEAD_COLUMN : WIDEST)
  const words = useMemo(() => stripHtml(show.description), [show.description])
  const list = episodes ?? []
  const facts = showFacts(
    show.categories,
    updateFrequency(
      list.map((episode) => episode.publishedAt),
      Date.now(),
    ),
  )
  const color = colorOf(page)
  const buttons = (
    <View
      className="flex-row items-center"
      style={{ gap: BUTTON.besidePill, maxWidth: "100%" }}
    >
      <PlayPill show={show} episodes={list} preview={Boolean(onFollow)} />
      {onFollow ? (
        <RoundButton
          symbol={{ name: "plus", fallback: Plus }}
          accessibilityLabel={`Follow ${show.title}`}
          busy={busy}
          disabled={busy}
          onPress={onFollow}
        />
      ) : isLocalFeedUrl(show.feedUrl) ? null : (
        <NewDownloads show={show} />
      )}
    </View>
  )
  const about = (
    <View style={{ width: column, paddingTop: UNDER_PILL }}>
      {waiting ? <WordsShape /> : null}
      {words ? <ShowWords words={words} page={page} width={column} /> : null}
      <View style={{ paddingTop: words ? UNDER_WORDS : 0 }}>
        <ShowFacts facts={facts} publisher={show.author} width={column} />
      </View>
      {problem ? (
        <Text
          variant="second"
          className="pt-3"
          style={{ color: PROBLEM }}
          accessibilityRole="alert"
        >
          {problem}
        </Text>
      ) : null}
    </View>
  )
  const note = onFollow || inSettings ? null : <AdsNote show={show} />
  return (
    <ToneProvider cover={page}>
      {/* The list's automatic inset puts the first row below the bar: pull the picture up under it. */}
      <View
        style={{ backgroundColor: color, marginTop: -barHeight }}
        onLayout={({ nativeEvent: { layout } }) =>
          onBottom?.(layout.height - barHeight)
        }
      >
        {/* Pulling the list down past its top shows the colour, not the page. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -1200,
            left: 0,
            right: 0,
            height: 1200,
            backgroundColor: color,
          }}
        />
        {place ? (
          <View
            style={{
              paddingLeft: left,
              paddingRight: right,
              paddingBottom: UNDER_FACTS,
            }}
          >
            <ShowBeside
              picture={show.imageUrl}
              title={show.title}
              place={place}
            >
              {buttons}
              {about}
            </ShowBeside>
            {note}
          </View>
        ) : (
          <>
            <View
              accessible
              accessibilityRole="header"
              accessibilityLabel={show.title}
            >
              <ShowPicture
                picture={show.imageUrl}
                title={show.title}
                page={page}
                top={top}
                beside={beside}
              />
            </View>
            <View
              className="items-center"
              style={{
                marginTop: top.pill - top.to,
                paddingLeft: left,
                paddingRight: right,
                paddingBottom: UNDER_FACTS,
              }}
            >
              {buttons}
              {about}
              <View style={{ width: column }}>{note}</View>
            </View>
          </>
        )}
      </View>
    </ToneProvider>
  )
}

/** Two lines of words and the facts under them, as high as the real ones. */
function WordsShape() {
  const { card } = useTone()
  return (
    <View className="gap-2.5 py-1" accessible accessibilityLabel="Loading">
      {(["100%", "72%", "46%"] as const).map((long) => (
        <View
          key={long}
          className="h-3 rounded-full"
          style={{ width: long, backgroundColor: card }}
        />
      ))}
    </View>
  )
}

/** What went wrong, on any cover's colour: iOS's red is not to be read on a dark blue. */
const PROBLEM = "#ffd0cc"

/**
 * The same in the left half of the open phone, beside the episodes. It stands still, and scrolls by
 * itself when a long text about the show was opened.
 */
export function ShowPane(props: Omit<Props, "beside" | "onBottom">) {
  return (
    <PaneScroll color={colorOf(props.page)} barHeight={props.barHeight}>
      <ShowHeader {...props} beside />
    </PaneScroll>
  )
}
