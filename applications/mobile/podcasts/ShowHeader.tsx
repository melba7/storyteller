// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import {
  Check,
  ChevronRight,
  Pause,
  Play,
  Plus,
  SkipForward,
} from "lucide-react-native"
import { useMemo } from "react"
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { MainPill, RoundButton } from "@/apple-look/Buttons"
import { ToneProvider, useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { type Rgb, colorOf } from "@/apple-look/tone"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import {
  capsuleLook,
  showPlayTarget,
  stripHtml,
  updateFrequency,
} from "@/modules/podcasts/episodeRowLook"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { pushOnce, settingsHref, timedPress } from "@/modules/podcasts/routes"
import {
  HEAD_COLUMN,
  PANE_BOTTOM,
  showFacts,
  showTop,
} from "@/modules/podcasts/showPage"

import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { ShowPicture } from "./ShowPicture"
import { ShowFacts, ShowWords } from "./ShowWords"
import { useEffectiveAdSettings } from "./useAdSettings"
import { useEpisodeSpeed } from "./useListenSpeed"
import { usePageFrame } from "./usePageFrame"

interface Props {
  show: Show
  /** The page's colour, made from the cover. */
  page: Rgb
  problem: string | null
  /** Called when the listener taps the check (following); the screen asks to confirm. */
  onUnfollow?: () => void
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

/** The note that ads skip by themselves here. It opens the show's settings, which decide it. */
function AdsNote({ show }: { show: Show }) {
  const tone = useTone()
  const router = useRouter()
  const segments = useSegments()
  const ad = useCSSVariable("--color-ad") as string
  if (!useEffectiveAdSettings(show).skipAds) return null
  return (
    <Pressable
      className="flex-row items-center gap-3 px-4 py-2.5 active:opacity-60"
      style={{
        minHeight: BUTTON.height,
        marginTop: SPACE.gridRows,
        borderRadius: RADIUS.note,
        backgroundColor: tone.card,
      }}
      accessibilityRole="link"
      accessibilityLabel="Ads skip by themselves on this show"
      accessibilityHint="Opens the show's settings"
      onPress={timedPress(() =>
        pushOnce(router, settingsHref(segments, show.id)),
      )}
    >
      <Icon as={SkipForward} size={18} color={ad} fill={ad} />
      <Text variant="second" className="flex-1" style={{ color: tone.ink }}>
        Ads skip by themselves here
      </Text>
      <Icon as={ChevronRight} size={16} strokeWidth={2.5} color={tone.quiet} />
    </Pressable>
  )
}

/**
 * The top of a show's page, as in Apple's app: the cover from edge to edge, melting into the page's
 * colour, on it a white pill and a round button, then two lines about the show and the facts. The
 * show's name is in its cover, so it is only said, and written where a show has no cover.
 */
export function ShowHeader({
  show,
  page,
  problem,
  onUnfollow,
  onFollow,
  busy = false,
  episodes = null,
  waiting = false,
  barHeight,
  beside = false,
  onBottom,
}: Props) {
  const top = showTop(useWindowFrame())
  const { left, right } = usePageFrame()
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
          <View
            className="flex-row items-center justify-center"
            style={{ gap: BUTTON.besidePill, maxWidth: "100%" }}
          >
            <PlayPill show={show} episodes={list} preview={Boolean(onFollow)} />
            {onFollow ? (
              <RoundButton
                symbol={{ name: "plus", fallback: Plus }}
                accessibilityLabel={`Follow ${show.title}`}
                disabled={busy}
                onPress={onFollow}
              >
                {busy ? <ActivityIndicator color="#ffffff" /> : undefined}
              </RoundButton>
            ) : (
              <RoundButton
                symbol={{ name: "checkmark", fallback: Check }}
                on
                accessibilityLabel={`Following ${show.title}. Tap to unfollow`}
                {...(onUnfollow ? { onPress: onUnfollow } : {})}
              />
            )}
          </View>
          <View
            className="w-full"
            style={{
              maxWidth: beside ? HEAD_COLUMN : 720,
              paddingTop: UNDER_PILL,
            }}
          >
            {waiting ? <WordsShape /> : null}
            {words ? <ShowWords words={words} page={page} /> : null}
            <View style={{ paddingTop: words ? UNDER_WORDS : 0 }}>
              <ShowFacts facts={facts} publisher={show.author} />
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
            {onFollow ? null : <AdsNote show={show} />}
          </View>
        </View>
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
    <ScrollView
      className="flex-1"
      style={{ backgroundColor: colorOf(props.page) }}
      // iOS's bars belong to the list in the other half. Here the glass's edge is the page's edge.
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: PANE_BOTTOM }}
      alwaysBounceVertical={false}
      // A tap on the clock takes the episodes to their top, which iOS does for one list only.
      scrollsToTop={false}
    >
      <ShowHeader {...props} barHeight={0} beside />
    </ScrollView>
  )
}
