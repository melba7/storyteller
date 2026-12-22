// LOFI-FORK: the podcasts section's bookmarks (see FORK.md).
//
// The words said at a bookmark. They are taken from the phone's own transcript and kept with
// the bookmark, so they are still there when the episode's download and transcript are gone.
// The publisher's transcript is not used: once ads are inserted its times are off.
import type { Bookmark } from "./bookmarks"
import type { TranscriptLine } from "./transcriptFormats"

/** A bookmark is made a moment after the words it is for, so the words begin this far back. */
const BEFORE_SECONDS = 12
/** About three lines of a list. */
const MAX_CHARS = 300

/** What was said just before a place and at it; empty where nobody speaks. */
export function wordsAt(
  lines: readonly TranscriptLine[],
  seconds: number,
): string {
  const near = lines.filter(
    (line) => line.end > seconds - BEFORE_SECONDS && line.start <= seconds,
  )
  let words = near.map((line) => line.text)
  while (words.length > 1 && words.join(" ").length > MAX_CHARS) {
    words = words.slice(1)
  }
  return words.join(" ")
}

/** The phone's transcript of an episode: all of it, or what is made of it so far. */
export type DeviceTranscript = {
  lines: readonly TranscriptLine[]
  finished: boolean
}

/**
 * Finds the words of the bookmarks that have none yet. A bookmark whose transcript is not
 * there, holds no line, or is not that far yet keeps waiting. Returns how many were filled in.
 */
export async function fillWords(deps: {
  wordless(): Promise<
    readonly Pick<Bookmark, "id" | "episodeId" | "positionSeconds">[]
  >
  transcript(episodeId: string): Promise<DeviceTranscript | null>
  save(id: string, words: string): Promise<void>
}): Promise<number> {
  const transcripts = new Map<string, DeviceTranscript | null>()
  let filled = 0
  for (const mark of await deps.wordless()) {
    let transcript = transcripts.get(mark.episodeId)
    if (transcript === undefined) {
      transcript = await deps.transcript(mark.episodeId)
      transcripts.set(mark.episodeId, transcript)
    }
    const last = transcript?.lines.at(-1)
    if (!transcript || !last) continue
    const { lines, finished } = transcript
    if (!finished && last.end <= mark.positionSeconds) continue
    await deps.save(mark.id, wordsAt(lines, mark.positionSeconds))
    filled += 1
  }
  return filled
}
