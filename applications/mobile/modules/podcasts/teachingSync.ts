// LOFI-FORK: the podcasts section's teaching files from the Mac (see FORK.md).
//
// Reads `Podcasts/teaching.json` from the linked sounds folder, fetches the files whose
// checksum is not the installed one and hands each to the native side, which checks and installs
// it. A file iCloud has not brought yet is tried again at the next run. A file the native side
// refuses is not sent again for some minutes, unless the list shows another checksum for it.
// Nothing on the phone is deleted because a file is missing. The rules are in
// teaching.ts. Not imported by any test, because the native modules are not there.
import * as FileSystem from "expo-file-system/legacy"

import { LofiScore } from "@/modules/lofi-score"

import { type AppleExport, parseAppleExport } from "./applePodcasts"
import { onLibraryChanged, wordsVersion } from "./changes"
import { listShows, rows } from "./db"
import { folderPodcastsOn } from "./folderShareStore"
import { backupIsNewer } from "./githubBackup"
import { readBackupAhead, sha256Of } from "./githubBackupSync"
import { Podcasts } from "./index"
import { type StoredEpisode, episodeFromRow, sortEpisodes } from "./library"
import { feedShows } from "./localFiles"
import { currentQueue } from "./phoneNotesSync"
import { type QueueEntry } from "./phoneQueue"
import {
  type Refusals,
  TEACHING_LIST_FILE,
  aheadEpisodesText,
  dueForAhead,
  filesToFetch,
  isBig,
  parseTeachingList,
  parseTeachingState,
  showTableText,
  stillRefused,
} from "./teaching"
import { aheadEpisodesQuery, textChanged } from "./teachingAhead"

const APPLE_FILE = "Podcasts/apple-podcasts.json"
let sentShows: string | null = null
let sentEpisodes: string | null = null
let lastEpisodesLook: number | null = null
// Whether the Mac has published marks of the night before (`ahead-ads.json`): only then is the
// table of episodes worth sending.
let aheadWanted = false
let watching = false
const refused: Refusals = {}

/** The Apple Podcasts export in the linked folder, or null when it is not there to read. */
async function appleExport(): Promise<AppleExport | null> {
  if (!LofiScore || !(await folderPodcastsOn())) return null
  try {
    const read = await LofiScore.readLinkedFolderFileStatus(APPLE_FILE)
    return read.status === "found" ? parseAppleExport(read.text) : null
  } catch {
    return null
  }
}

/** Tells the native side which feed is which show, when the followed shows are not as last told. */
export async function sendTeachingShows(): Promise<void> {
  if (!Podcasts) return
  const text = showTableText(await listShows(), await appleExport())
  if (text === sentShows) return
  await Podcasts.setTeachingShows(text)
  sentShows = text
}

/**
 * Tells the native side which episode is which (feed, guid and title by episode id), so the Mac's
 * marks of the night before find theirs. Only once the Mac has published marks, and at most once
 * a minute unless `force` says the marks have just come. The native side is told only when the
 * table is not the one last sent. `readQueue` reads the phone's list of next episodes, which a
 * run that needs it elsewhere too reads once for both.
 */
export async function sendAheadEpisodes(
  force = false,
  readQueue: () => Promise<QueueEntry[]> = currentQueue,
): Promise<void> {
  if (!Podcasts || !aheadWanted) return
  const now = Date.now()
  if (!force && !dueForAhead(lastEpisodesLook, now)) return
  lastEpisodesLook = now
  const shows = await listShows()
  // The episodes of the phone's list for the Mac are the ones it marks, so they must be found
  // even when they are older than the newest few of their show. Without the list (a failed read)
  // the table is still worth sending.
  const queue = await readQueue().catch((cause) => {
    console.warn("Couldn't read the phone's list of next episodes", cause)
    return []
  })
  // Only what the table can hold is read from the database, show by show.
  const episodes: Record<string, StoredEpisode[]> = {}
  for (const show of feedShows(shows)) {
    const guids = queue
      .filter((one) => one.feed === show.feedUrl)
      .map((one) => one.guid)
    const query = aheadEpisodesQuery(show.id, guids)
    episodes[show.id] = sortEpisodes(
      (await rows(query.sql, query.params)).map(episodeFromRow),
    )
  }
  const text = aheadEpisodesText(shows, episodes, queue)
  if (!textChanged(text, sentEpisodes)) return
  await Podcasts.setAheadEpisodes(text)
  sentEpisodes = text
}

/** The Mac marks nothing any more: the table of episodes is not read again until a run asks. */
export function restAheadEpisodes(): void {
  aheadWanted = false
}

/**
 * Sends the tables again whenever a show or an episode comes, goes or changes its name. Starts once.
 * A saved place changes neither table, and while something plays one is told every minute.
 */
export function watchTeachingShows(): void {
  if (watching) return
  watching = true
  let sent = wordsVersion()
  onLibraryChanged(() => {
    if (wordsVersion() === sent) return
    sent = wordsVersion()
    sendTeachingShows().catch((cause) =>
      console.warn(
        "Couldn't tell the phone which feeds are which shows",
        cause,
      ),
    )
    sendAheadEpisodes().catch((cause) =>
      console.warn("Couldn't tell the phone which episodes are which", cause),
    )
  })
}

/**
 * Fetches and installs the teaching files that are new. Never throws for a missing file.
 * `readQueue` is passed on to `sendAheadEpisodes`.
 */
export async function syncTeaching(
  readQueue: () => Promise<QueueEntry[]> = currentQueue,
): Promise<void> {
  if (!Podcasts || !LofiScore) return
  const read = await LofiScore.readLinkedFolderFileStatus(TEACHING_LIST_FILE)
  const list = read.status === "found" ? parseTeachingList(read.text) : null
  // The GitHub backup's marks, when they were written after the Mac's (githubBackup.ts). While
  // iCloud has not brought the list or the Mac's file down, the Mac's file is not known, so the
  // backup waits (else an older backup file could replace a newer one of the Mac's).
  const backup = await readBackupAhead().catch(() => null)
  let backupAhead: string | null = null
  if (backup !== null && read.status !== "notDownloaded") {
    const icloud = list?.["ahead-ads.json"]
      ? await LofiScore.readLinkedFolderFileStatus("Podcasts/ahead-ads.json")
      : null
    if (icloud?.status !== "notDownloaded") {
      const icloudText = icloud?.status === "found" ? icloud.text : null
      if (backupIsNewer(icloudText, backup)) backupAhead = backup
    }
  }
  if (list === null && backupAhead === null) return
  // The tables go first, so a file that names shows or episodes is read the moment it is installed.
  await sendTeachingShows()
  aheadWanted = list?.["ahead-ads.json"] !== undefined || backupAhead !== null
  await sendAheadEpisodes(true, readQueue)
  const state = parseTeachingState(await Podcasts.getTeachingState())
  if (backupAhead !== null) await installBackup(backupAhead, state.installed)
  for (const name of filesToFetch(
    list ?? {},
    state.installed,
    stillRefused(refused, Date.now()),
  )) {
    if (name === "ahead-ads.json" && backupAhead !== null) continue
    const listed = list?.[name]
    if (!listed) continue
    try {
      const done = isBig(name)
        ? await installCopy(name, listed.sha256)
        : await installText(name, listed.sha256)
      if (done === false) {
        refused[name] = { sha256: listed.sha256, at: Date.now() }
        console.warn(`The phone did not take ${name} from the Mac`)
      }
    } catch (cause) {
      console.warn(`Couldn't install ${name} from the Mac`, cause)
    }
  }
}

/** Hands a file over as text. Null when iCloud has not brought it yet, else whether the phone took it. */
async function installText(
  name: string,
  sha256: string,
): Promise<boolean | null> {
  if (!Podcasts || !LofiScore) return null
  const file = await LofiScore.readLinkedFolderFileStatus(`Podcasts/${name}`)
  if (file.status !== "found") return null
  return await Podcasts.installTeachingFile(name, file.text, sha256)
}

/** The same for a big file: it is copied out of the linked folder and the copy is handed over. */
async function installCopy(
  name: string,
  sha256: string,
): Promise<boolean | null> {
  if (!Podcasts || !LofiScore) return null
  const copy = `${FileSystem.cacheDirectory ?? ""}${name}`
  const found = await LofiScore.copyLinkedFolderFile(`Podcasts/${name}`, copy)
  if (found.status !== "copied") return null
  try {
    return await Podcasts.installTeachingCopy(name, copy, sha256)
  } finally {
    // The phone moves a copy it takes, and leaves one it does not.
    await FileSystem.deleteAsync(copy, { idempotent: true })
  }
}

/** Installs the backup's ahead-ads.json unless it is the one installed or was refused. */
async function installBackup(
  text: string,
  installed: Readonly<Record<string, string>>,
): Promise<void> {
  if (!Podcasts) return
  const name = "ahead-ads.json"
  try {
    const sha = await sha256Of(text)
    if (installed[name]?.toLowerCase() === sha) return
    if (stillRefused(refused, Date.now())[name] === sha) return
    if (!(await Podcasts.installTeachingFile(name, text, sha))) {
      refused[name] = { sha256: sha, at: Date.now() }
      console.warn("The phone did not take the GitHub backup's marks")
    }
  } catch (cause) {
    console.warn("Couldn't install the GitHub backup's marks", cause)
  }
}
