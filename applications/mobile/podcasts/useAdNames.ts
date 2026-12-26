// LOFI-FORK: who the ads of an episode are for (see FORK.md).
import { useEffect, useState } from "react"

import { MOVE } from "@/apple-look/look"
import { adNames, isNameless } from "@/modules/podcasts/adNames"
import { type AdsFile } from "@/modules/podcasts/ads"
import { type Show } from "@/modules/podcasts/library"
import { loadTranscript } from "@/modules/podcasts/transcriptLoad"

import { useTranscript } from "./useTranscripts"

type Names = ReadonlyMap<number, string>

/**
 * The names of the ads that their finder gave none, by where each starts, from what is said in them.
 * Only the transcript that the phone made is read: its times are those of the sound on the phone,
 * from which the ads were found. A show's own can be another copy's. An episode without a nameless ad
 * reads none, and the others only when the page has slid in and drawn its own beginning of it.
 */
export function useAdNames(
  episodeId: string,
  file: AdsFile | null,
  show: Show | null,
): Names | undefined {
  const device = useTranscript(episodeId)
  const isMade = device?.state === "done"
  const isAsked = isMade && file !== null && file.ads.some(isNameless)
  const title = show?.title ?? ""
  const author = show?.author ?? ""
  const [read, setRead] = useState<{ id: string; names: Names } | null>(null)
  useEffect(() => {
    if (!isAsked) return
    let live = true
    const timer = setTimeout(() => {
      loadTranscript({
        id: episodeId,
        transcriptUrl: null,
        transcriptType: null,
        device,
      }).then(
        ({ lines }) => {
          if (!live) return
          const own = [title, author].filter((name) => name !== "")
          setRead({ id: episodeId, names: adNames(file.ads, lines ?? [], own) })
        },
        // Without the words the row says "Ad", as it did before.
        () => {},
      )
    }, MOVE.panel * 3)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [episodeId, isAsked, device, file, title, author])
  // What was read for the episode shown before this one is never handed on.
  return read?.id === episodeId ? read.names : undefined
}
