// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useRouter } from "expo-router"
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
import { PlayerVolume, VOLUME_HEIGHT } from "@/apple-look/player/PlayerVolume"
import { playerColors } from "@/apple-look/player/playerColors"
import { chapterArtwork } from "@/modules/podcasts/chapters"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import {
  closePlayer,
  playerGone,
  playerShown,
} from "@/modules/podcasts/playerGate"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { takePlayerPageRequest } from "@/modules/podcasts/playerPageRequest"
import { whenPlayerPresented } from "@/modules/podcasts/playerPresented"
import { dateWords } from "@/modules/podcasts/playerSheet"
import { isPreviewId } from "@/modules/podcasts/preview"
import { previewHref, pushOnce, showHref } from "@/modules/podcasts/routes"
import { openTranscript } from "@/modules/podcasts/transcriptGate"

import { Artwork } from "./Artwork"
import { PlayerClose } from "./PlayerClose"
import { PlayerMenu } from "./PlayerMenu"
import { PlayingTrack, usePlayingMarks } from "./PlayerNowPlaying"
import { type PlayerPanel } from "./PlayerPages"
import { playerPanel } from "./PlayerPanelPage"
import { PlayerToolbar } from "./PlayerToolbar"
import { PlayerTransport } from "./PlayerTransport"
import { useChapters } from "./useChapters"
import { usePlayingColors } from "./usePlayingColors"

/** The show's small cover beside the title, where the big picture is the episode's own. */
const MARK = 60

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
  // A screen that opened the player may have asked for a page (the menu's "View Transcript").
  const [requested] = useState(() => takePlayerPageRequest())
  const [panel, setPanel] = useState<PlayerPanel>(
    requested === "transcript" ? "art" : (requested ?? "art"),
  )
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
  return (
    <Playing
      {...closing}
      episode={episode}
      show={show ?? null}
      panel={panel}
      onPanel={setPanel}
    />
  )
}

type Closing = { close: ReactNode; onClose: () => void }

function Playing({
  episode,
  show,
  panel: chosen,
  onPanel,
  close,
  onClose,
}: Closing & {
  episode: StoredEpisode
  show: Show | null
  panel: PlayerPanel
  onPanel: (panel: PlayerPanel) => void
}) {
  const router = useRouter()
  const cover = show?.imageUrl ?? episode.imageUrl ?? null
  const colors = usePlayingColors(episode, show)
  const playing = usePlayerValue((v) => v.isPlaying)
  const chapters = useChapters(episode.id)
  // The chapter's own picture, which changes at a chapter and not on every tick.
  const chapterArt = usePlayerValue((v) => chapterArtwork(chapters, v.position))
  const picture = chapterArt ?? episode.imageUrl ?? cover
  const marks = usePlayingMarks(episode.id, show)
  // The chapters panel goes away with the chapters (a new episode without any).
  const panel = chosen === "chapters" && chapters.length === 0 ? "art" : chosen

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
      testID="podcasts-player"
      colors={colors}
      playing={playing}
      picture={(width) => (
        <Artwork uri={picture} size={width} className="rounded-none border-0" />
      )}
      over={dateWords(episode.publishedAt)}
      title={episode.title}
      second={
        show
          ? {
              label: show.title,
              accessibilityLabel: `Go to the show ${show.title}`,
              onPress: () => goToShow(show),
            }
          : null
      }
      mark={
        cover !== null && picture !== cover ? (
          <Artwork uri={cover} size={MARK} className="rounded-[5px] border-0" />
        ) : null
      }
      track={
        <PlayingTrack
          episode={episode}
          show={show}
          chapters={chapters}
          marks={marks}
          onChapters={() => onPanel("chapters")}
        />
      }
      transport={<PlayerTransport />}
      middle={
        VOLUME_HEIGHT > 0
          ? { height: VOLUME_HEIGHT, content: <PlayerVolume /> }
          : null
      }
      row={<PlayerToolbar panel={panel} onPanel={onPanel} marks={marks} />}
      panel={playerPanel({ panel, episode, show, chapters, onPanel })}
      onPicture={() => onPanel("art")}
      menu={<PlayerMenu onPanel={onPanel} />}
      close={close}
      onClose={onClose}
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
      title="Nothing is playing"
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
