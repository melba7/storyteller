// LOFI-FORK: the Storyteller Lofi fork's atmosphere module (see FORK.md).
import { requireOptionalNativeModule } from "expo-modules-core"

/** A sound of the atmosphere, as the native module names it. */
export type LofiAmbientSound =
  | "rain"
  | "heavyRain"
  | "rainIndoors"
  | "thunder"
  | "wind"
  | "strongWind"
  | "snow"
  | "fireplace"
  | "campfire"
  | "seaShore"
  | "openSea"
  | "river"
  | "dripping"
  | "forest"
  | "birdsong"
  | "nightInsects"
  | "nightForest"
  | "swamp"
  | "crowd"
  | "city"
  | "oldTown"
  | "horses"
  | "train"
  | "ship"
  | "machinery"
  | "clock"
  | "roomTone"
  | "hushedRoom"
  | "murmur"
  | "emptyHall"
  | "electricHum"
  | "kitchen"
  | "workshop"
  | "farmyard"
  | "motorVehicle"
  | "aircraft"
  | "spaceship"
  | "deepDrone"
  | "footsteps"
  | "running"
  | "breathing"
  | "heartbeat"
  | "swimming"
  | "climbing"
  | "fighting"
  | "writing"
  | "meal"
  | "work"
  | (string & {})

/** The atmosphere sounds' state: quiet sounds of the scene under the voice. */
export type LofiAtmosphereStatus = {
  enabled: boolean
  /** False when this build cannot play them. */
  available: boolean
  /** The level of a sound at full, in dB under the voice. */
  levelDB: number
  defaultLevelDB: number
  /** The slider's range, quietest first. */
  levelRange: number[]
  /** How much is going on, 0 to 1: how many of a scene's sounds play, how far the quieter ones sit back, how much it lifts in the gaps between sentences. */
  intensity: number
  defaultIntensity: number
  /** Imported recordings, synthesised stand-ins, both, or nothing. */
  source: "imported" | "standIns" | "mixed" | "none"
  preparing: boolean
  /** Sounds with a recording, of `totalSounds`. */
  sounds: number
  totalSounds: number
  /** More specific sounds (church bells, a waterfall) with recordings. */
  variants: number
  /** "personal" in your own builds, which may play personal-use recordings; "publish" in an App Store build. */
  edition: "personal" | "publish"
  /** Short narration pauses where the sound swells or hushes: the setting, and whether this app can pause its narrator. */
  pausesEnabled: boolean
  pausesAvailable: boolean
  /** One-off sounds (a knock, a clap of thunder, the door of a change of scene): the setting (on by default), and how many of `totalOneShots` have a recording or stand-in. */
  oneShotsEnabled: boolean
  oneShots: number
  totalOneShots: number
  /** The open book has an atmosphere track, and where it came from. */
  track: boolean
  trackOrigin?: string
  /** The place being narrated and its sounds. Only ever the present. */
  place?: string
  playing: LofiAmbientSound[]
  /** The sounds playing, by sound (a variant counts as its sound), once each. Missing from apps before 2026-12-26. */
  playingSounds?: LofiAmbientSound[]
  /** The sounds the listener stopped in the open book. Missing from apps before 2026-12-26. */
  stoppedSounds?: LofiAmbientSound[]
  chapterDip: boolean
  /** Off because the narration plays through the car. */
  routeMuted: boolean
  missingSounds: LofiAmbientSound[]
  engineRunning: boolean
  lastError?: string
}

/** What reading a small file from the linked sounds folder found. */
export type LinkedFileRead =
  | { status: "found"; text: string }
  | { status: "notLinked" | "folderGone" | "missing" | "notDownloaded" }
  | { status: "unreadable"; message: string }

/** What writing a small file into the linked sounds folder came to. */
export type LinkedFileWrite =
  | { status: "written" | "notLinked" | "folderGone" }
  | { status: "unwritable"; message: string }

/** Whose the linked sounds folder is (see `linkedFolderOwner`). */
export type LinkedFolderOwner = "mine" | "someoneElse" | "notLinked"

/** What copying a big file out of the linked sounds folder came to. */
export type LinkedFileCopy =
  | { status: "copied"; bytes: number }
  /** iCloud was asked for the file and it is not on the phone yet: ask again later. */
  | { status: "waiting" | "missing" | "notLinked" | "folderGone" }
  | { status: "unreadable"; message: string }

export type LofiLinkedFolder = {
  name: string
  /** Seconds since 1970, when the folder was last looked at. */
  lastSync?: number
  /** When the last look began that left nothing behind: what was there then is on the phone. */
  lastFullSync?: number
  /** What the last look found, or why it failed. */
  lastResult?: string
  syncing: boolean
  /** While files are being copied: how many are done, of how many. */
  copied?: number
  toCopy?: number
  /** Of the files still to copy, how many iCloud is still downloading. */
  downloading?: number
}

/** The atmosphere's state, as the native module reports it. */
export type LofiStatus = {
  mutedInCar: boolean
  /** The sounds while reading on screen with the narration stopped. */
  followsReading: boolean
  /** The imported sounds folder. */
  folder: {
    /** A folder has been imported. */
    imported: boolean
    importedFolderName?: string
    /**
     * The sounds folder the app keeps up to date with: whatever is added to it
     * (scores from the Mac, new sounds or tracks) is copied when the app opens,
     * comes back to the foreground, or opens a book without a score. Missing
     * when no folder is linked.
     */
    linkedFolder?: LofiLinkedFolder
  }
  /** The book the narrator has loaded, if any. */
  book?: {
    id: string
    text: "off" | "waiting" | "loading" | "ready" | "unavailable"
    detail?: string
  }
  playback: {
    narrating: boolean
    /** Following the pages you read on screen, with the narration stopped. */
    reading: boolean
    sentence?: number
    estimatedRate: number
  }
  atmosphere: LofiAtmosphereStatus
  recentEvents: string[]
  lastError?: string
}

/** What a look at the linked folder copied. */
export type LofiSyncSummary = {
  folderName: string
  added: number
  updated: number
  notDownloaded: number
  scores: number
  atmosphereTracks: number
  recordings: number
  /** The whole folder was imported afresh. */
  fresh: boolean
  /** One line: "New: 2 book scores, 1 sound". */
  description: string
}

export type LofiImportSummary = {
  folderName: string
  /** Recordings from the folder's Atmosphere folder. */
  recordings: number
  /** Book scores and plain atmosphere tracks. */
  scores: number
  atmosphereTracks: number
  /** Files that were still only in iCloud and were left out. */
  notDownloaded: number
}

/** One stop of the sound check: a steady scene already heard (or in the book's opening), and where its narration starts. */
export type LofiSoundCheckStop = {
  /** The stop's first sentence. */
  globalIndex: number
  /** The last sentence it may play: the scene holds until here, all heard before. */
  lastIndex: number
  /** quietRoom, loud, outdoors, water, weather, travel, oneOff or other. */
  kind: string
  /** Main sound first: a layer key ("river.runningTap") with its level, or a one-off's name. */
  sounds: { key: string; level?: string }[]
  placeName?: string
  /** For a one-off stop, the sentence of the one-off. */
  cueIndex?: number
  /** The audio file as the player names it, for `seekTo`. */
  relativeUrl: string
  start: number
}

/** What plays during a sound check stop, kept with its answer. */
export type LofiSoundCheckReading = {
  voices: {
    sound: string
    variant?: string
    level?: string
    recording: string
    gainDB: number
    atGainCap: boolean
  }[]
  missingSounds: string[]
  /** One-off sounds asked for that have no recording. */
  missingOneShots: string[]
  /** How many one-off sounds have played since the book opened. */
  oneShotsPlayed: number
  /** builtIn, wired, bluetooth, airPlay, carPlay or other. */
  route: string
  routeMuted: boolean
  voiceLoudnessLUFS: number
  bedLevelDB: number
  oneShotsEnabled: boolean
  pausesEnabled: boolean
}

type LofiScoreNativeModule = {
  /**
   * With `prepare` false the sound engine is not built, for callers that only
   * read the folder's state.
   */
  getStatus(prepare?: boolean): Promise<LofiStatus>
  setMutedInCar(muted: boolean): Promise<LofiStatus>
  /**
   * Shows the Files folder picker, copies the sounds and keeps a link to the
   * folder; null when the listener cancels.
   */
  importSoundsFolder(): Promise<LofiImportSummary | null>
  /** Copies what is new in the linked folder now; null when none is linked. */
  syncSoundsFolder(): Promise<LofiSyncSummary | null>
  /** Forgets the linked folder; the sounds already copied stay. */
  unlinkSoundsFolder(): Promise<LofiStatus>
  /**
   * Keeps a score fetched from the server (the text of
   * `GET /api/v2/books/<id>/lofi-score`) with its book, and reads the book
   * again with it when it is the one open. Rejects when the text is not a
   * score or the book is not on the device.
   */
  installBookScore(bookUuid: string, score: string): Promise<LofiStatus>
  /**
   * The text of one small file below the linked sounds folder, such as
   * `Podcasts/apple-podcasts.json`. Null when no folder is linked or the file
   * is missing, not downloaded from iCloud yet, or not text.
   */
  readLinkedFolderFile(path: string): Promise<string | null>
  /** The same read, saying why there is nothing when there is nothing. */
  readLinkedFolderFileStatus(path: string): Promise<LinkedFileRead>
  /**
   * Writes a small text file below the linked sounds folder (such as
   * `Podcasts/phone-notes.jsonl`), replacing the one there.
   */
  writeLinkedFolderFile(path: string, text: string): Promise<LinkedFileWrite>
  /**
   * Whose the linked sounds folder is: `someoneElse` when another person shared it with this one
   * through iCloud Drive, `notLinked` when none is linked or it cannot be opened.
   */
  linkedFolderOwner(): Promise<LinkedFolderOwner>
  /**
   * Copies a file below the linked sounds folder (such as `Podcasts/prepared/<name>.mp3`) to `to`,
   * a file address or path in the app's own folders, replacing what is there. The path may not
   * leave the folder. A file iCloud has not put on the phone yet is asked for and answers
   * `waiting` at once. After a copy iCloud's own download of the file is given back.
   */
  copyLinkedFolderFile(path: string, to: string): Promise<LinkedFileCopy>
  /** Deletes the imported sounds and forgets the linked folder. */
  removeImportedSounds(): Promise<LofiStatus>
  setAtmosphereEnabled(enabled: boolean): Promise<LofiStatus>
  /** null goes back to the default level. */
  setAtmosphereLevel(level: number | null): Promise<LofiStatus>
  /** How much is going on, 0 to 1; null goes back to the default. */
  setAtmosphereIntensity(intensity: number | null): Promise<LofiStatus>
  /** Short narration pauses where the sound swells (a crowded hall, a storm breaking) or hushes. */
  setAtmospherePauses(enabled: boolean): Promise<LofiStatus>
  /** One-off sounds on the sentences that say they happen, and the door, engine or splash of a change of scene. On by default. */
  setAtmosphereOneShots(enabled: boolean): Promise<LofiStatus>
  /** Stops one sound in the open book, or lets it play again. */
  setSoundStopped(sound: string, stopped: boolean): Promise<LofiStatus>
  /** The imported sounds' Atmosphere/CREDITS.md, or null when they had none. */
  getAtmosphereCredits(): Promise<string | null>
  /** The sounds while reading on screen with the narration stopped. */
  setFollowsReading(enabled: boolean): Promise<LofiStatus>
  /** The page you are reading now starts at this clip (as `getClip` finds it). */
  readerReached(
    bookUuid: string,
    relativeUrl: string,
    start: number,
  ): Promise<void>
  /** You stopped reading on screen (left the app or the book). */
  readerStopped(): Promise<void>
  /**
   * Up to `count` sound check stops in the open book, all at or before where
   * the narration is now. Rejects with a readable reason when the book has no
   * sounds or nothing has been heard yet.
   */
  getSoundCheckStops(count: number): Promise<LofiSoundCheckStop[]>
  /** What plays now, with each sound's level, recording and gain; null when the sounds are off. */
  getSoundCheckReading(): Promise<LofiSoundCheckReading | null>
  /** Says the narration is about to be moved to a stop starting at this sentence. */
  soundCheckWillJump(globalIndex: number): Promise<void>
}

/**
 * The native module, or null where it does not exist (Android, the web, and
 * builds without the fork's native code).
 */
export const LofiScore =
  requireOptionalNativeModule<LofiScoreNativeModule>("LofiScore")
