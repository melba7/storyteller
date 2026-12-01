// LOFI-FORK: the podcasts section's transcripts (see FORK.md).
//
// Gets the lines to show: the feed's transcript file (fetched when the transcript opens and
// kept in podcasts.db's cache for a week), or the one made on the phone. Not imported by any
// test, because the database and the native module are not there; the rules are in
// transcriptChoice.ts, transcriptLines.ts and transcriptFormats/.
import { cacheGet, cachePut } from "./dbFeeds"
import type { TranscriptInfo } from "./index"
import {
  deviceChoice,
  deviceSource,
  partialCovers,
  transcriptCacheFresh,
  transcriptCacheKey,
  transcriptSource,
} from "./transcriptChoice"
import {
  type TranscriptLine,
  TranscriptFormatError,
  parseTranscript,
} from "./transcriptFormats"
import { deviceLines } from "./transcriptLines"
import { getPartialTranscript, getTranscript } from "./transcriptsNative"

export type TranscriptResult =
  | {
      lines: TranscriptLine[]
      source: "feed" | "device"
      /** The phone's transcript is still being made: its percent, or null when not known. */
      partial?: { percent: number | null }
    }
  | { lines: null; reason: string }

/** A transcript file bigger than this is not read. */
const MAX_CHARS = 5_000_000

function cachedLines(value: string): TranscriptLine[] | null {
  try {
    const lines: unknown = JSON.parse(value)
    return Array.isArray(lines) && lines.length > 0
      ? (lines as TranscriptLine[])
      : null
  } catch {
    return null
  }
}

/** How long the transcript file may take before it is treated as not loadable. */
const FETCH_TIMEOUT_MS = 12_000

/**
 * The transcript file's text. A network that hangs would otherwise keep the transcript
 * loading for the system's own 60 s limit, so one limit covers the answer and its body. A
 * file whose announced size is too big is refused before its body is read.
 */
export async function fetchTranscriptText(url: string): Promise<string> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  // The timer also rejects, so a fetch or a body that ignores the abort signal can't hang us.
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error("timeout"))
    }, FETCH_TIMEOUT_MS)
  })
  // Whichever of the two loses the race must not become an unhandled rejection.
  timeout.catch(() => {})
  try {
    const response = await Promise.race([
      fetch(url, { signal: controller.signal }),
      timeout,
    ])
    if (!response.ok) {
      throw new TranscriptFormatError(
        `The transcript couldn't be loaded (the server said ${response.status}).`,
      )
    }
    // The header counts bytes, and a character is at most three of them.
    const announced = Number(response.headers.get("content-length"))
    if (announced > MAX_CHARS * 3) {
      throw new TranscriptFormatError("This transcript is too big to open.")
    }
    const text = await Promise.race([response.text(), timeout])
    if (text.length > MAX_CHARS) {
      throw new TranscriptFormatError("This transcript is too big to open.")
    }
    return text
  } catch (cause) {
    if (cause instanceof TranscriptFormatError) throw cause
    throw new TranscriptFormatError(
      "The transcript couldn't be loaded. Check the connection and try again.",
    )
  } finally {
    clearTimeout(timer)
  }
}

async function fromFeed(url: string, type: string): Promise<TranscriptLine[]> {
  const key = transcriptCacheKey(url)
  const kept = await cacheGet(key).catch(() => null)
  if (kept && transcriptCacheFresh(kept.savedAt, Date.now())) {
    const lines = cachedLines(kept.value)
    if (lines) return lines
  }
  const text = await fetchTranscriptText(url)
  const lines = parseTranscript(text, type)
  await cachePut(key, JSON.stringify(lines)).catch(() => {})
  return lines
}

async function fromDevice(episodeId: string): Promise<TranscriptLine[] | null> {
  const json = await getTranscript(episodeId)
  return json === null ? null : deviceLines(json)
}

/** The lines saved so far of a transcript being made, or the reason there are none yet. */
async function fromPartial(
  episodeId: string,
  percent: number | null,
  empty: string,
): Promise<TranscriptResult> {
  const json = await getPartialTranscript(episodeId).catch(() => null)
  const lines = json === null ? null : deviceLines(json)
  return lines
    ? { lines, source: "device", partial: { percent } }
    : { lines: null, reason: empty }
}

/**
 * The transcript to show for an episode, or why there is none. The phone's own comes first
 * when it is finished or already covers `playhead` (seconds), because the feed's is timed
 * against the publisher's cut and drifts once ads are inserted. Else the feed's; when it
 * can't be loaded or read, the phone's partial one is used if there is one, else the reason
 * is the feed's.
 */
export async function loadTranscript(episode: {
  id: string
  transcriptUrl: string | null
  transcriptType: string | null
  device: TranscriptInfo | undefined
  /** Seconds into the episode that plays; null (or left out) when it is not playing. */
  playhead?: number | null
}): Promise<TranscriptResult> {
  const choice = deviceChoice(episode.device)
  const partial =
    choice.kind === "partial"
      ? await fromPartial(episode.id, choice.percent, choice.empty)
      : null
  const source = transcriptSource({
    feedUrl: episode.transcriptUrl,
    feedType: episode.transcriptType,
    device: episode.device,
    partialCovers:
      partial?.lines != null &&
      partialCovers(partial.lines, episode.playhead ?? null),
  })
  let reason: string | null = null
  if (source.kind === "feed") {
    try {
      return { lines: await fromFeed(source.url, source.type), source: "feed" }
    } catch (cause) {
      reason =
        cause instanceof TranscriptFormatError
          ? cause.message
          : "The transcript couldn't be opened."
    }
  }
  if (partial) {
    if (partial.lines || reason === null) return partial
    return { lines: null, reason }
  }
  const device = deviceSource(episode.device)
  if (device.kind === "device") {
    const lines = await fromDevice(episode.id).catch(() => null)
    if (lines) return { lines, source: "device" }
    return {
      lines: null,
      reason: reason ?? "The transcript couldn't be opened.",
    }
  }
  return {
    lines: null,
    reason:
      reason ??
      (device.kind === "none"
        ? device.reason
        : "The transcript couldn't be opened."),
  }
}
