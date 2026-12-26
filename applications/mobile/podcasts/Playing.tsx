// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useRouter } from "expo-router"
import { type ReactNode } from "react"

import { PlayerFrame } from "@/apple-look/player/PlayerFrame"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { shownState } from "@/modules/podcasts/playback"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { isPreviewId } from "@/modules/podcasts/preview"
import { previewHref, pushOnce, showHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { PlayerMenu } from "./PlayerMenu"
import { panelContent } from "./PlayerPanelPage"
import { TranscriptPage } from "./TranscriptPage"
import { type PlayerPanel } from "./playerPanel"
import { usePlayingBlock } from "./usePlayingBlock"
import { usePlayingColors } from "./usePlayingColors"
import { useReading, useTranscriptInPanel } from "./useReading"

/**
 * What plays, in the frame both players share (apple-look/player/PlayerFrame.tsx). The queue, the
 * chapters, the notes, the bookmarks and the transcript take the picture's place. Where the player
 * has one column, the transcript has the whole glass instead (TranscriptPage). The player and the
 * transcript's own page both draw this, so a fold leads from one look to the other in either.
 */
export function Playing({
  episode,
  show,
  panel,
  find = "",
  close,
  onClose,
  onPanel,
  onTranscript,
}: {
  episode: StoredEpisode
  show: Show | null
  panel: PlayerPanel
  /** Words to look for in the transcript. */
  find?: string
  close: ReactNode
  /** Leaves the player. */
  onClose: () => void
  onPanel: (panel: PlayerPanel) => void
  /** Opens the transcript, or closes it while it is there. */
  onTranscript: () => void
}) {
  const router = useRouter()
  const colors = usePlayingColors(episode, show)
  const playing = usePlayerValue((v) => shownState(v).playing)
  const inPanel = useTranscriptInPanel()
  const reads = panel === "transcript"
  const reading = useReading(reads ? episode.id : null, find)
  const { block, chapters, picture } = usePlayingBlock({
    episode,
    show,
    lit: panel,
    onPanel,
    onTranscript,
  })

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

  if (reads && !inPanel) {
    return (
      <TranscriptPage
        episode={episode}
        colors={colors}
        reading={reading}
        onClose={onTranscript}
      />
    )
  }
  return (
    <PlayerFrame
      {...block}
      testID={reads ? "podcasts-transcript" : "podcasts-player"}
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
        reading,
        onPanel,
      })}
      onPicture={() => onPanel("art")}
      onUpNext={panel === "queue" ? undefined : () => onPanel("queue")}
      menu={<PlayerMenu onPanel={onPanel} onClose={onClose} />}
      close={close}
      onClose={onClose}
    />
  )
}
