// LOFI-FORK: the podcasts section's tests (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { LIST_NOTES_LIMIT, SHOW_EPISODES_SQL } from "./episodeSql"
import {
  type StoredEpisode,
  episodeFromRow,
  listEpisodeFromRow,
  sortEpisodes,
  withFullText,
} from "./library"
import { gateOnFocus } from "./screenChanges"
import { addEpisode, addShow, openTestDatabase } from "./testDatabase"

type Rows = Record<string, unknown>[]

function library() {
  const db = openTestDatabase()
  addShow(db)
  addShow(db, "show-2")
  const long = "x".repeat(LIST_NOTES_LIMIT * 3)
  // Dates tie, are missing and are out of order; played and archived differ inside a tie.
  addEpisode(db, { id: "a", published_at: 5, played: 1, notes: long })
  addEpisode(db, { id: "b", published_at: null })
  addEpisode(db, { id: "c", published_at: 9, notes: "<p>short</p>" })
  addEpisode(db, { id: "d", published_at: 5, people: '["Joe"]' })
  addEpisode(db, { id: "e", published_at: 5, archived: 1 })
  addEpisode(db, { id: "f", published_at: null, played: 1 })
  addEpisode(db, { id: "g", published_at: 1, position_seconds: 3 })
  addEpisode(db, { id: "h", published_at: 5 })
  addEpisode(db, { id: "z", show_id: "show-2", published_at: 7 })
  const full = sortEpisodes(
    (
      db
        .prepare("SELECT * FROM episodes WHERE show_id = ?")
        .all("show-1") as Rows
    ).map(episodeFromRow),
  )
  const list = (db.prepare(SHOW_EPISODES_SQL).all("show-1") as Rows).map(
    listEpisodeFromRow,
  )
  return { full, list }
}

describe("a show page's list read", () => {
  it("gives the same episodes in the same order, all but notes and people", () => {
    const { full, list } = library()
    const rest = ({ notes, people, partial, ...kept }: StoredEpisode) => kept
    expect(list.map(rest)).toEqual(full.map(rest))
    expect(list.every((e) => e.partial && e.people.length === 0)).toBe(true)
  })

  it("cuts long notes and leaves short ones", () => {
    const { list } = library()
    const notes = new Map(list.map((e) => [e.id, e.notes]))
    expect(notes.get("a")).toHaveLength(LIST_NOTES_LIMIT)
    expect(notes.get("c")).toBe("<p>short</p>")
  })

  it("gets its full notes and people back for whoever needs them", () => {
    const { full, list } = library()
    expect(list.map((row, at) => withFullText(row, full[at]!))).toEqual(full)
  })

  it("drops what the cut left unfinished", () => {
    const cut = (tail: string) => {
      const start = "Words. ".padEnd(LIST_NOTES_LIMIT - tail.length, "y")
      return listEpisodeFromRow({ notes: start + tail, notes_cut: 1 }).notes
        .length
    }
    for (const tail of [
      '<a href="https://exa',
      "&nbs",
      "[words](https://exa",
      "<style>.a{color:red}",
    ]) {
      expect(cut(tail)).toBe(LIST_NOTES_LIMIT - tail.length)
    }
    expect(cut("2 < 3")).toBe(LIST_NOTES_LIMIT)
  })
})

describe("gateOnFocus", () => {
  it("holds the version while the screen is away and tells it on focus", () => {
    let version = 1
    let focused = true
    const onFocus = new Set<() => void>()
    const gate = gateOnFocus(
      { subscribe: () => () => {}, getSnapshot: () => version },
      {
        isFocused: () => focused,
        onFocus: (listener) => {
          onFocus.add(listener)
          return () => onFocus.delete(listener)
        },
      },
    )
    const listener = vi.fn()
    const stop = gate.subscribe(listener)
    focused = false
    version = 2
    expect(gate.getSnapshot()).toBe(1)
    focused = true
    for (const tell of onFocus) tell()
    expect(listener).toHaveBeenCalledOnce()
    expect(gate.getSnapshot()).toBe(2)
    stop()
    expect(onFocus.size).toBe(0)
  })
})
