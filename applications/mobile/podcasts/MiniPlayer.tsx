// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import {
  Ellipsis,
  List,
  MessageSquareQuote,
  Moon,
  RotateCcw,
  RotateCw,
} from "lucide-react-native"
import { useSyncExternalStore } from "react"

import { TapMenu } from "@/apple-look/TapMenu"
import { BookMini } from "@/apple-look/mini/BookMini"
import { MiniButton, MiniWord } from "@/apple-look/mini/MiniButton"
import {
  MiniFrame,
  type MiniMenu,
  useMiniForm,
} from "@/apple-look/mini/MiniFrame"
import { type MiniNow } from "@/apple-look/mini/miniRules"
import { showSection } from "@/apple-look/section"
import { skipNoteUndoLabel, skipNoteWords } from "@/modules/podcasts/ads"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { miniPlayerLabel } from "@/modules/podcasts/playbackRules"
import { skipLabel } from "@/modules/podcasts/playbackSettings"
import { openPlayer } from "@/modules/podcasts/playerGate"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { skipSymbol, speedWords } from "@/modules/podcasts/playerLook"
import { miniSubtitle, noteTakesRow } from "@/modules/podcasts/playerSheet"
import { pushOnce } from "@/modules/podcasts/routes"
import { sleepButtonLabel } from "@/modules/podcasts/sleepTimer"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { Artwork } from "./Artwork"
import { useEpisodeMenu } from "./EpisodeMenu"
import { usePlaybackSettings } from "./usePlaybackSettings"
import { pressUndo, useSkipNote } from "./useSkipNote"
import { useSleepTimer } from "./useSleepTimer"

/**
 * What sits in the tab bar's accessory in both halves of the app: the book or the episode that was
 * played last (apple-look/mini/playedLast.ts). How it looks is in apple-look/mini/MiniFrame.tsx.
 *
 * The player still slides up as a page of its own. Link.AppleZoom zooms only from a Link's own
 * trigger into a pushed screen of the same navigator, and the accessory is drawn by the native tab
 * bar outside the stack, so there is no trigger to zoom from.
 */
export function MiniPlayerContent({ now }: { now: MiniNow }) {
  // The two are read as they are, so the menu is not built again at every tick of the clock.
  const episode = useSyncExternalStore(
    player.subscribe,
    () => player.getView().episode,
  )
  const show = useSyncExternalStore(
    player.subscribe,
    () => player.getView().show,
  )
  if (now?.kind === "book") return <BookMini {...now} />
  return episode ? <EpisodeMini episode={episode} show={show} /> : null
}

/**
 * The episode. The player's state is read in pieces: each is a plain value, so this draws again
 * only when one of them changes. The spoken label is built in the selector, so it changes only when
 * the minutes left do.
 */
function EpisodeMini({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const router = useRouter()
  const label = usePlayerValue((view) =>
    miniPlayerLabel(episode.title, view.position, view.duration, view.rate),
  )
  const error = usePlayerValue((view) => view.error)
  const isPlaying = usePlayerValue((view) => view.isPlaying)
  const isBuffering = usePlayerValue((view) => view.isBuffering)
  const { form, width, onLayout } = useMiniForm()
  const { skipForward } = usePlaybackSettings()
  const note = useSkipNote()
  const words = note ? skipNoteWords(note) : null
  const entries = useEpisodeMenu(episode, show)
  const menu: MiniMenu = {
    layout: entries.layout,
    select: (id) => {
      // Its pages are Podcasts', also when the tabs show Books.
      if (id === "episode" || id === "show") showSection("podcasts")
      entries.select(id)
    },
  }
  return (
    <MiniFrame
      testID="podcasts-mini-player"
      form={form}
      onLayout={onLayout}
      label={label}
      picture={(size) => (
        <Artwork
          uri={episode.imageUrl ?? show?.imageUrl ?? null}
          size={size}
          className="rounded-[5px] border-0"
        />
      )}
      title={episode.title}
      line={error ?? miniSubtitle(episode.publishedAt)}
      note={
        note && words !== null && error === null
          ? {
              words,
              undoLabel: skipNoteUndoLabel(note),
              onUndo: pressUndo,
              alone:
                form !== "long" &&
                noteTakesRow(words, width, form === "shrunk"),
            }
          : null
      }
      menu={menu}
      onOpen={() => openPlayer(router)}
      play={{
        playing: isPlaying,
        busy: isBuffering,
        onPress: () => void player.togglePlayPause(),
      }}
      forward={{
        symbol: skipSymbol("ahead", skipForward),
        fallback: RotateCw,
        badge: skipForward,
        label: skipLabel("ahead", skipForward),
        onPress: () => void player.skip(skipForward),
      }}
      long={
        form === "long"
          ? {
              before: <Before />,
              sleep: <Sleep />,
              after: <After title={episode.title} menu={menu} />,
            }
          : null
      }
    />
  )
}

/** Speed and back, at the left of play. */
function Before() {
  const router = useRouter()
  const speed = speedWords(usePlayerValue((view) => view.rate))
  const { skipBack } = usePlaybackSettings()
  return (
    <>
      <MiniWord
        text={speed.text}
        label={speed.accessibilityLabel}
        width={48}
        quiet
        onPress={() => pushOnce(router, "/podcasts/speed")}
      />
      <MiniButton
        symbol={skipSymbol("back", skipBack)}
        fallback={RotateCcw}
        badge={skipBack}
        label={skipLabel("back", skipBack)}
        width={48}
        onPress={() => void player.skip(-skipBack)}
      />
    </>
  )
}

function Sleep() {
  const router = useRouter()
  const state = useSleepTimer()
  const on = state.kind !== "none"
  return (
    <MiniButton
      symbol={on ? "moon.zzz.fill" : "moon.zzz"}
      fallback={Moon}
      label={sleepButtonLabel(null, state)}
      width={48}
      size={20}
      quiet={!on}
      onPress={() => pushOnce(router, "/podcasts/sleep")}
    />
  )
}

/** "…", the transcript and Up Next. */
function After({ title, menu }: { title: string; menu: MiniMenu }) {
  const router = useRouter()
  return (
    <>
      <TapMenu
        trigger={
          <MiniButton
            symbol="ellipsis"
            fallback={Ellipsis}
            label={`More for ${title}`}
            width={54}
            onPress={() => {}}
          />
        }
        label={`More for ${title}`}
        entries={layoutEntries(menu.layout)}
        onSelect={menu.select}
      />
      <MiniButton
        symbol="quote.bubble"
        fallback={MessageSquareQuote}
        label="Transcript"
        width={54}
        onPress={() => openPlayer(router, "transcript")}
      />
      <MiniButton
        symbol="list.bullet"
        fallback={List}
        label="Playing Next"
        width={54}
        onPress={() => openPlayer(router, "queue")}
      />
    </>
  )
}
