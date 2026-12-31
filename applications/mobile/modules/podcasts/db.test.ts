// LOFI-FORK: the library's own reads on a real file (db.ts and the files beside it, see FORK.md).
import type { DatabaseSync } from "node:sqlite"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { libraryVersion, wordsVersion } from "./changes"
import {
  lastPlayed,
  listEpisodesInOrder,
  saveArtworkColor,
  saveOwnOrder,
  savePlayback,
  searchEpisodes,
} from "./db"
import { addBookmark, deleteBookmark, renameBookmark } from "./dbBookmarks"
import {
  clearHistory,
  listHistory,
  listStarred,
  setPlayed,
  setStarred,
} from "./dbEpisodes"
import {
  addToPlaylist,
  deletePlaylist,
  removeFromPlaylist,
  saveItemOrder,
  savePlaylist,
  smartCounts,
  smartEpisodes,
} from "./dbPlaylists"
import { saveShowSettings, unarchiveEpisodes } from "./dbSettings"
import { HISTORY_LIMIT, LIST_NOTES_LIMIT } from "./episodeSql"
import { DEFAULT_RULES, type DownloadedFilter } from "./playlistRules"
import { newPlaylist } from "./playlists"
import { DEFAULT_SHOW_SETTINGS } from "./showSettings"
import { addEpisode, addShow } from "./testDatabase"

// Before anything of the app: it stands in for the phone's own files.
const { openLibrary } = await vi.hoisted(() => import("./testLibrary"))

let db: DatabaseSync
beforeEach(() => {
  db = openLibrary()
  addShow(db)
})

const ids = (found: readonly { id: string }[]) => found.map(({ id }) => id)

describe("lastPlayed", () => {
  it("is the episode heard last, with its show", async () => {
    expect(await lastPlayed()).toBeNull()
    addShow(db, "show-2", "Another show")
    addEpisode(db, { id: "a", history_at: 5 })
    addEpisode(db, { id: "b", show_id: "show-2", history_at: 9 })
    expect(await lastPlayed()).toMatchObject({
      episode: { id: "b" },
      show: { id: "show-2", title: "Another show" },
    })
  })
})

describe("the lists of the Library", () => {
  const notes = "x".repeat(LIST_NOTES_LIMIT * 3)

  it("read only the start of the notes, and say so", async () => {
    addEpisode(db, { id: "a", notes, starred_at: 1, history_at: 1 })
    const playlist = { rules: DEFAULT_RULES, sort: "newest" as const }
    for (const list of [
      await listStarred(),
      await listHistory(),
      await smartEpisodes(playlist, new Set(), 10),
    ])
      expect(list).toMatchObject([
        { id: "a", partial: true, notes: "x".repeat(LIST_NOTES_LIMIT) },
      ])
  })

  it("end the history at its limit", async () => {
    for (let at = 1; at <= HISTORY_LIMIT + 5; at++)
      addEpisode(db, { id: `e${at}`, history_at: at })
    const history = await listHistory()
    expect(history).toHaveLength(HISTORY_LIMIT)
    expect(history[0]?.id).toBe(`e${HISTORY_LIMIT + 5}`)
  })
})

describe("listEpisodesInOrder", () => {
  it("keeps the order asked for, without the ones that are gone", async () => {
    for (const id of ["a", "b", "c"]) addEpisode(db, { id })
    expect(ids(await listEpisodesInOrder(["c", "x", "a"]))).toEqual(["c", "a"])
  })
})

describe("a smart playlist of what is on the phone", () => {
  const phone = new Set(["e3", "e7", "e8"])
  const playlist = (downloaded: DownloadedFilter) => ({
    rules: { ...DEFAULT_RULES, downloaded },
    sort: "newest" as const,
  })
  beforeEach(() => {
    for (let at = 1; at <= 9; at++)
      addEpisode(db, { id: `e${at}`, published_at: at })
  })

  it("has the first ones that fit, also past the limit's place in the library", async () => {
    expect(ids(await smartEpisodes(playlist("downloaded"), phone, 2))).toEqual([
      "e8",
      "e7",
    ])
    expect(ids(await smartEpisodes(playlist("downloaded"), phone, 9))).toEqual([
      "e8",
      "e7",
      "e3",
    ])
    expect(
      ids(await smartEpisodes(playlist("notDownloaded"), phone, 3)),
    ).toEqual(["e9", "e6", "e5"])
  })

  it("is counted by its ids, the others by a number", async () => {
    const [either, on, off] = await smartCounts([
      playlist("any"),
      playlist("downloaded"),
      playlist("notDownloaded"),
    ])
    expect(either).toBe(9)
    expect(on).toHaveLength(9)
    expect(off).toEqual(on)
  })
})

describe("the search in the library", () => {
  it("finds an episode by its title, its show and its notes", async () => {
    addEpisode(db, { id: "a", title: "Moon base", notes: "Lunar camp" })
    addEpisode(db, { id: "b", title: "Rockets", published_at: 9 })
    const found = async (input: string) =>
      (await searchEpisodes(input)).map(({ episode }) => episode.id)
    expect(await found("moom base")).toEqual(["a"])
    expect(await found("camp")).toEqual(["a"])
    expect(await found("nothing")).toEqual([])
  })

  it("is not made again for a change that touches no word of it", async () => {
    addEpisode(db, { id: "a" })
    const [episode] = await listEpisodesInOrder(["a"])
    const playlist = newPlaylist("p", 0, 1, "manual")
    const words = wordsVersion()
    const changes = libraryVersion()
    await setStarred(["a"], true)
    await setPlayed(["a"], true)
    await clearHistory()
    await savePlayback("a", 5, false)
    await saveOwnOrder(["show-1"])
    await saveArtworkColor("show-1", "#123456")
    await saveShowSettings("show-1", DEFAULT_SHOW_SETTINGS)
    await savePlaylist(playlist)
    await addToPlaylist("p", episode!, null)
    await saveItemOrder("p", ["a"])
    await removeFromPlaylist("p", "a")
    await deletePlaylist("p")
    const bookmark = await addBookmark("a", 5)
    await renameBookmark(bookmark, "Here")
    await deleteBookmark(bookmark.id)
    expect(libraryVersion()).toBe(changes + 15)
    expect(wordsVersion()).toBe(words)
    await unarchiveEpisodes(["a"])
    expect(wordsVersion()).toBe(words + 1)
  })
})
