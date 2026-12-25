// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useLocalSearchParams, useRouter } from "expo-router"
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import {
  PictureShape,
  TrackShape,
  TransportShape,
} from "@/apple-look/player/PlayerShapes"
import { playerColors } from "@/apple-look/player/playerColors"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import {
  closePlayer,
  playerGone,
  playerShown,
} from "@/modules/podcasts/playerGate"
import { shownState } from "@/modules/podcasts/playback"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { takePlayerPageRequest } from "@/modules/podcasts/playerPageRequest"
import { whenPlayerPresented } from "@/modules/podcasts/playerPresented"
import { isPreviewId } from "@/modules/podcasts/preview"
import { previewHref, pushOnce, showHref } from "@/modules/podcasts/routes"
import { openTranscript } from "@/modules/podcasts/transcriptGate"

import { Artwork } from "./Artwork"
import { PlayerClose } from "./PlayerClose"
import { PlayerMenu } from "./PlayerMenu"
import { panelContent } from "./PlayerPanelPage"
import { panelFrom, showPlayerPanel, usePlayerPanel } from "./playerPanel"
import { usePlayingBlock } from "./usePlayingBlock"
import { usePlayingColors } from "./usePlayingColors"

/**
 * The player: the frame both players share (apple-look/player/PlayerFrame.tsx) with what plays in
 * it. The queue, the chapters, the notes and the bookmarks take the picture's place. The transcript
 * is a page of its own over the whole screen (TranscriptScreen), opened from the last row.
 */
export function PlayerScreen() {
  const router = useRouter()
  // The gate (playerGate.ts) knows the page is up from here to the unmount.
  useEffect(() => {
    playerShown()
    return () => playerGone()
  }, [])
  // A screen that opened the player may have asked for a page (the menu's "View Transcript"), and
  // so may a link.
  const { panel } = useLocalSearchParams<{ panel?: string }>()
  const [requested] = useState(() => {
    const page = takePlayerPageRequest()
    showPlayerPanel(panelFrom(page ?? panel))
    return page
  })
  // The transcript is its own page, pushed once this one is up: a modal pushed while it still
  // slides can be dropped by the native stack. The request is for this mount only: once it has
  // run, the effect running again (the router changed, Fast Refresh) does not open the page again,
  // for instance after it was closed.
  const transcriptAsked = useRef(false)
  useEffect(() => {
    if (requested !== "transcript" || transcriptAsked.current) return
    return whenPlayerPresented(() => {
      if (transcriptAsked.current) return
      transcriptAsked.current = true
      if (player.getView().episode) openTranscript(router)
    })
  }, [requested, router])
  // The episode and the show are read as they are, so a tick of the clock draws nothing here.
  const episode = useSyncExternalStore(
    player.subscribe,
    () => player.getView().episode,
  )
  const show = useSyncExternalStore(
    player.subscribe,
    () => player.getView().show,
  )

  // Through the gate, so a double tap on the close control goes back only once.
  function close() {
    closePlayer(router)
  }
  const closing = {
    close: <PlayerClose onClose={close} />,
    onClose: close,
  }
  if (!episode) return <NothingPlays {...closing} />
  return <Playing {...closing} episode={episode} show={show ?? null} />
}

type Closing = { close: ReactNode; onClose: () => void }

function Playing({
  episode,
  show,
  close,
  onClose,
}: Closing & {
  episode: StoredEpisode
  show: Show | null
}) {
  const router = useRouter()
  const colors = usePlayingColors(episode, show)
  const playing = usePlayerValue((v) => shownState(v).playing)
  const chosen = usePlayerPanel()
  const { block, chapters, picture } = usePlayingBlock({
    episode,
    show,
    lit: chosen,
    onPanel: showPlayerPanel,
    onTranscript: () => openTranscript(router),
  })
  // The chapters panel goes away with the chapters (a new episode without any).
  const without = useStayedWithout(
    chosen === "chapters" && chapters.length === 0,
    episode.id,
  )
  const panel = without ? "art" : chosen

  function goToShow(to: Show) {
    // The player is a modal, so its own segments name no tab: use the tab you were in.
    const segments = lastTabSegments()
    onClose()
    pushOnce(
      router,
      isPreviewId(episode.id)
        ? previewHref(segments, to.feedUrl)
        : showHref(segments, to.id),
    )
  }

  return (
    <PlayerFrame
      {...block}
      testID="podcasts-player"
      colors={colors}
      playing={playing}
      picture={(width) => (
        <Artwork uri={picture} size={width} className="rounded-none border-0" />
      )}
      second={
        show
          ? {
              label: show.title,
              accessibilityLabel: `Go to the show ${show.title}`,
              onPress: () => goToShow(show),
            }
          : null
      }
      panel={panelContent({
        panel,
        episode,
        show,
        chapters,
        onPanel: showPlayerPanel,
      })}
      onPicture={() => showPlayerPanel("art")}
      menu={<PlayerMenu onPanel={showPlayerPanel} />}
      close={close}
      onClose={onClose}
    />
  )
}

/** The chapters come a moment after the episode. So long their panel waits for them. */
const CHAPTERS_WAIT_MS = 6000

/** Whether the chapters have not come although their panel waited for them. */
function useStayedWithout(waiting: boolean, episodeId: string): boolean {
  const [without, setWithout] = useState<string | null>(null)
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setTimeout(() => setWithout(episodeId), CHAPTERS_WAIT_MS)
    return () => clearTimeout(timer)
  }, [waiting, episodeId])
  return waiting && without === episodeId
}

/** The same page with nothing in it. */
function NothingPlays({ close, onClose }: Closing) {
  return (
    <PlayerFrame
      testID="podcasts-player"
      colors={playerColors(null)}
      playing={false}
      picture={(width, height) => (
        <PictureShape width={width} height={height} />
      )}
      title="Nothing Is Playing"
      second={{ label: "Pick an episode to start." }}
      track={<TrackShape />}
      transport={<TransportShape />}
      row={null}
      panel={null}
      onPicture={() => {}}
      close={close}
      onClose={onClose}
    />
  )
}
