// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useLocalSearchParams, useRouter } from "expo-router"
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

import { useStandingFold } from "@/apple-look/Halves"
import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import {
  PictureShape,
  TrackShape,
  TransportShape,
} from "@/apple-look/player/PlayerShapes"
import { chosenBy } from "@/apple-look/player/panelBeside"
import { playerColors } from "@/apple-look/player/playerColors"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import {
  closePlayer,
  playerGone,
  playerShown,
} from "@/modules/podcasts/playerGate"
import { player } from "@/modules/podcasts/playerInstance"
import { takePlayerPageRequest } from "@/modules/podcasts/playerPageRequest"
import { whenPlayerPresented } from "@/modules/podcasts/playerPresented"
import { openTranscript } from "@/modules/podcasts/transcriptGate"

import { PlayerClose } from "./PlayerClose"
import { Playing } from "./Playing"
import { type PlayerPanel, panelFrom, showPlayerPanel } from "./playerPanel"
import { useTranscriptInPanel } from "./useReading"
import { useShownPanel } from "./useShownPanel"

/**
 * The player, with a panel beside it where there is room (useShownPanel.ts). In one column the
 * transcript is a page of its own over it (TranscriptScreen), opened from the last row.
 */
export function PlayerScreen() {
  const router = useRouter()
  // The gate (playerGate.ts) knows the page is up from here to the unmount.
  useEffect(() => {
    playerShown()
    return () => playerGone()
  }, [])
  const inPanel = useTranscriptInPanel()
  // A screen that opened the player may have asked for a page (the menu's "View Transcript"), and
  // so may a link.
  const { panel } = useLocalSearchParams<{ panel?: string }>()
  const [transcriptPage] = useState(() => {
    const asked = panelFrom(takePlayerPageRequest() ?? panel)
    const page = asked === "transcript" && !inPanel
    showPlayerPanel(page ? null : asked)
    return page
  })
  // The transcript is its own page, pushed once this one is up: a modal pushed while it still
  // slides can be dropped by the native stack. The request is for this mount only: once it has
  // run, the effect running again (the router changed, Fast Refresh) does not open the page again,
  // for instance after it was closed.
  const transcriptAsked = useRef(false)
  useEffect(() => {
    if (!transcriptPage || transcriptAsked.current) return
    return whenPlayerPresented(() => {
      if (transcriptAsked.current) return
      transcriptAsked.current = true
      if (player.getView().episode) openTranscript(router)
    })
  }, [transcriptPage, router])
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
  return <WithPanel {...closing} episode={episode} show={show ?? null} />
}

type Closing = { close: ReactNode; onClose: () => void }

function WithPanel({
  episode,
  ...rest
}: Closing & {
  episode: StoredEpisode
  show: Show | null
}) {
  const router = useRouter()
  const beside = useStandingFold() !== null
  const inPanel = useTranscriptInPanel()
  const panel = useShownPanel(episode, beside)
  const onPanel = (next: PlayerPanel) => showPlayerPanel(chosenBy(next, beside))
  return (
    <Playing
      {...rest}
      episode={episode}
      panel={panel}
      onPanel={onPanel}
      onTranscript={() => {
        if (panel === "transcript") onPanel("art")
        else if (inPanel) onPanel("transcript")
        else openTranscript(router)
      }}
    />
  )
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
