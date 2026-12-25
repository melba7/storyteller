// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { useCallback, useState } from "react"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { transcriptInPanel } from "@/modules/podcasts/transcriptFrame"
import {
  type TranscriptPlace,
  createPlace,
} from "@/modules/podcasts/transcriptPlace"

/** Whether the transcript is a panel of the player in this window, or a page of its own. */
export function useTranscriptInPanel(): boolean {
  const { width, height } = useWindowFrame()
  return transcriptInPanel({ width, height, bent: useHalfFolded() })
}

export interface Reading {
  place: TranscriptPlace
  /** The search field is open. */
  searching: boolean
  search: (on: boolean) => void
}

/**
 * What one does in the transcript, kept over the page and the panel, so a fold changes nothing.
 * `of` is the episode while its transcript is open, and null otherwise: it begins anew with each.
 * `find` are words that a link brought to look for.
 */
export function useReading(of: string | null, find: string): Reading {
  const begin = (words: string) => ({
    of,
    place: createPlace(words),
    searching: words !== "",
  })
  const [now, setNow] = useState(() => begin(find))
  if (now.of !== of) setNow(begin(""))
  const search = useCallback(
    (searching: boolean) => setNow((before) => ({ ...before, searching })),
    [],
  )
  return { place: now.place, searching: now.searching, search }
}
