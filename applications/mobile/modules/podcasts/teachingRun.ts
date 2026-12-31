// LOFI-FORK: the podcasts section's teaching files from the Mac (see FORK.md).
//
// Runs the exchange with the Mac where the Apple Podcasts list is read (the app's start and
// coming to the front): first the teaching files come in, then the phone's notes go out, then
// the Mac's prepared copies of episodes are taken (preparedRun.ts), so a slow copy never delays
// the notes. At most once in ten minutes, or twice a day while the Mac marks nothing any more
// (then never at Play). Never waited for, and nothing here throws. Not imported by any test,
// because the native modules are not there; the rules for how often are dueForTeaching and
// dueForPlay in teaching.ts and macIsSilent in macExchange.ts.
import { LofiScore } from "@/modules/lofi-score"

import { MAP_LOOK_MS } from "./episodeMap"
import { lookForEpisodeMap } from "./episodeMapRun"
import { Podcasts } from "./index"
import {
  type Came,
  NOTHING_CAME,
  type Went,
  countAheadMarks,
  macIsSilent,
} from "./macExchange"
import { loadSilentAt, recordExchange, saveSilentAt } from "./macExchangeStore"
import { DIARY_FILE, NOTES_FILE } from "./phoneNotes"
import { currentQueue, syncPhoneNotes } from "./phoneNotesSync"
import { QUEUE_FILE } from "./phoneQueue"
import { runPrepared } from "./preparedRun"
import { dueForPlay, dueForTeaching, parseTeachingState } from "./teaching"
import { sharedRead } from "./teachingAhead"
import {
  restAheadEpisodes,
  syncTeaching,
  watchTeachingShows,
} from "./teachingSync"

const AHEAD_FILE = "ahead-ads.json"

let lastRun: number | null = null
// When the last run found the Mac silent (null: it is at work; undefined: not read yet).
let silentAt: number | null | undefined
let running = false
let current: Promise<void> = Promise.resolve()
let watchingPlay = false

/** The checksums of the teaching files the phone has installed, by name. */
async function installedFiles(): Promise<Record<string, string>> {
  return parseTeachingState((await Podcasts?.getTeachingState()) ?? null)
    .installed
}

/** The Mac's marks as they lie in the linked folder, or null when they are not there to read. */
async function marksText(): Promise<string | null> {
  const read = await LofiScore?.readLinkedFolderFileStatus(
    `Podcasts/${AHEAD_FILE}`,
  )
  return read?.status === "found" ? read.text : null
}

/** What came in the teaching files: how many changed, and how many episodes the new marks are for. */
async function cameFrom(
  before: Record<string, string>,
  after: Record<string, string>,
): Promise<Pick<Came, "files" | "marks">> {
  const changed = Object.keys(after).filter(
    (name) => after[name] !== before[name],
  )
  const text = changed.includes(AHEAD_FILE) ? await marksText() : null
  const marks = text === null ? 0 : countAheadMarks(text, Date.now() / 1000)
  return { files: changed.filter((name) => name !== AHEAD_FILE).length, marks }
}

/** Notes whether the Mac still marks episodes, which says when the next run is due. */
async function noteSilence(): Promise<void> {
  const text = await marksText()
  const now = Date.now()
  silentAt = text !== null && macIsSilent(text, now / 1000) ? now : null
  if (silentAt !== null) restAheadEpisodes()
  await saveSilentAt(silentAt)
}

/** What the Mac can see from the phone in the linked folder: the list, the notes and the diary. */
async function wentNow(): Promise<Went> {
  const there = async (path: string) =>
    (await LofiScore?.readLinkedFolderFileStatus(path))?.status === "found"
  return {
    list: await there(QUEUE_FILE),
    notes: await there(NOTES_FILE),
    diary: await there(DIARY_FILE),
  }
}

/**
 * The run that is going, or one that is done: for a caller that must not end before the exchange
 * does (the background task). It never rejects.
 */
export function teachingSyncDone(): Promise<void> {
  return current
}

/**
 * Also runs the exchange when Play is pressed (at most once a minute), never delaying the start.
 * Starts once.
 */
function watchPlay(): void {
  if (watchingPlay) return
  watchingPlay = true
  void import("./playerInstance")
    .then(({ player }) => {
      let wasPlaying = false
      let episodeId: string | null = null
      // The Mac's map of the playing episode is looked for once the exchange has brought the
      // Mac's marks (see episodeMapRun.ts).
      const lookForMap = (id: string | null) =>
        void teachingSyncDone().then(() => lookForEpisodeMap(id))
      player.subscribe(() => {
        const view = player.getView()
        const id = view.episode?.id ?? null
        if (view.isPlaying && (!wasPlaying || id !== episodeId)) {
          runTeachingSync(true)
          lookForMap(id)
        }
        wasPlaying = view.isPlaying
        episodeId = id
      })
      // While an episode plays, the Mac's files are looked at again, so marks and a map the Mac
      // finishes in the middle of the episode are used for the rest of it.
      setInterval(() => {
        if (!wasPlaying || episodeId === null || silentAt) return
        runTeachingSync()
        lookForMap(episodeId)
      }, MAP_LOOK_MS)
    })
    .catch((cause: unknown) =>
      console.warn("Couldn't watch for Play to look for the Mac's work", cause),
    )
}

/** Whether a run is due. A silent Mac's last look counts from one start of the app to the next. */
async function isDue(atPlay: boolean, now: number): Promise<boolean> {
  if (silentAt === undefined) silentAt = await loadSilentAt()
  const due = atPlay ? dueForPlay : dueForTeaching
  return due(silentAt ?? lastRun, now, silentAt !== null)
}

/**
 * Starts the exchange when it is due, and returns at once. `atPlay` is for a Play: due a minute
 * after the last run instead of ten.
 */
export function runTeachingSync(atPlay = false): void {
  const now = Date.now()
  watchPlay()
  if (running) return
  running = true
  current = (async () => {
    // The table of episodes and the phone's list for the Mac both need the list of next episodes:
    // it is read once for the run, and only if one of them asks.
    const queue = sharedRead(currentQueue)
    try {
      watchTeachingShows()
      if (!(await isDue(atPlay, now))) return
      lastRun = now
      const before = await installedFiles().catch(
        (): Record<string, string> => ({}),
      )
      let came: Came = NOTHING_CAME
      try {
        await syncTeaching(queue)
        came = {
          ...NOTHING_CAME,
          ...(await cameFrom(before, await installedFiles())),
        }
      } catch (cause) {
        console.warn("Couldn't read the teaching files from the Mac", cause)
      }
      await syncPhoneNotes(queue)
      // The number of copies taken, when the run says it (see runPrepared); else none counted.
      const taken: unknown = await runPrepared(queue)
      if (typeof taken === "number" && taken > 0)
        came = { ...came, copies: taken }
      await recordExchange(Date.now(), came, await wentNow())
      await noteSilence()
    } catch (cause) {
      console.warn("Couldn't exchange files with the Mac", cause)
    } finally {
      running = false
    }
  })()
}
