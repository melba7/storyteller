// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { useEffect, useState } from "react"

import { useTone } from "@/apple-look/Tone"
import { MOVE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { openPlayer } from "@/modules/podcasts/playerGate"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { loadTranscript } from "@/modules/podcasts/transcriptLoad"

import { EpisodeSection } from "./EpisodeSection"
import { useTranscript } from "./useTranscripts"

/** So many letters fill the lines that are shown. */
const LETTERS = 420
const LINES = 5

/**
 * That the phone made a transcript, and its first lines. For the episode in the player the heading
 * opens it there, where its words follow the voice. Nothing when there is none.
 */
export function EpisodeTranscript({ episode }: { episode: StoredEpisode }) {
  const tone = useTone()
  const router = useRouter()
  const device = useTranscript(episode.id)
  const inPlayer = usePlayerValue((view) => view.episode?.id === episode.id)
  const made = device?.state === "done"
  // Null until the lines were read, empty when they could not be.
  const [start, setStart] = useState<string | null>(null)
  useEffect(() => {
    if (!made) return
    let live = true
    // The file of a long episode is large: the page has slid in before it is read.
    const timer = setTimeout(() => {
      loadTranscript({
        id: episode.id,
        transcriptUrl: null,
        transcriptType: null,
        device,
      }).then(
        ({ lines }) => {
          if (!live) return
          let words = ""
          for (const line of lines ?? []) {
            if (words.length > LETTERS) break
            words += `${line.text} `
          }
          setStart(words.trim())
        },
        () => {
          if (live) setStart("")
        },
      )
    }, MOVE.panel * 2)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [episode.id, made, device])
  const read = made && start !== null
  if (!read && !(inPlayer && (made || episode.transcriptUrl))) return null
  return (
    <EpisodeSection
      title="Transcript"
      line={made ? "Made on this iPhone" : "From the show"}
      onPress={inPlayer ? () => openPlayer(router, "transcript") : undefined}
    >
      {made && start ? (
        <Text
          variant="body"
          style={{ color: tone.ink, fontFamily: "ui-serif" }}
          numberOfLines={LINES}
        >
          {start}
        </Text>
      ) : null}
    </EpisodeSection>
  )
}
