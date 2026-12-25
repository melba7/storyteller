// LOFI-FORK: what the menus of a book offer (see FORK.md).
import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { type UUID } from "@/uuid"

import {
  bookMenu,
  downloadEntries,
  entryOf,
  heldEntries,
  pageMenu,
  statusEntries,
  statusName,
} from "./bookMenu"
import { type Format } from "./carryOn"

type Book = Parameters<typeof bookMenu>[0]
type State = "NONE" | "QUEUED" | "DOWNLOADING" | "DOWNLOADED"

const STATUSES = [
  { uuid: "s1" as UUID, name: "To read" },
  { uuid: "s2" as UUID, name: "Reading" },
]

function book(states: Partial<Record<Format, State>>): Book {
  const file = (format: Format) =>
    states[format] ? { downloadStatus: states[format] } : null
  return {
    status: STATUSES[1],
    position: null,
    ebook: file("ebook"),
    audiobook: file("audiobook"),
    readaloud: file("readaloud"),
  } as unknown as Book
}

const titles = (entries: { title: string }[]) =>
  entries.map(({ title }) => title)

describe("the menu that opens on holding a cover", () => {
  const menu = bookMenu(book({ ebook: "DOWNLOADED", audiobook: "NONE" }), {
    statuses: STATUSES,
    available: ["ebook", "audiobook"],
  })

  it("goes to iOS as words, with what an entry does left out", () => {
    const held = JSON.parse(heldEntries(menu)) as typeof menu
    expect(titles(held)).toEqual(titles(menu))
    expect(held.map(({ entries }) => entries && titles(entries))).toEqual(
      menu.map(({ entries }) => entries && titles(entries)),
    )
    expect(heldEntries(menu)).not.toContain("does")
    // iOS answers with the id, also of an entry behind another one.
    const inside = held.flatMap(({ entries = [] }) => entries)
    expect(inside.length).toBeGreaterThan(2)
    for (const { id } of inside) expect(entryOf(menu, id)?.does).toBeDefined()
  })

  it("is made when it opens: a cover has one view for it and not one for each entry", () => {
    // Expo Router's `Link.Menu` makes a native view of every entry: ten and more for each cover.
    const tile = readFileSync(
      new URL("../BookTileLink.ios.tsx", import.meta.url),
      "utf8",
    )
    expect(tile).toContain("<OwnSwipeView")
    expect(tile).not.toContain("<Link")
  })
})

describe("a book's menu", () => {
  it("goes on with the book first, the way it was left, and then the other way", () => {
    // Most covers have no button of their own, so both ways stand here.
    const menu = bookMenu(book({ readaloud: "DOWNLOADED" }), {
      statuses: STATUSES,
      available: ["readaloud"],
    })
    expect(titles(menu)).toEqual([
      "Listen",
      "Read",
      "Reading Status",
      "Remove Download",
    ])
    expect(menu.slice(0, 2).map(({ does }) => does)).toEqual([
      { what: "carryOn", way: { way: "listen", format: "readaloud" } },
      { what: "carryOn", way: { way: "read", format: "readaloud" } },
    ])
    const text = bookMenu(book({ ebook: "DOWNLOADED" }), {
      statuses: [],
      available: [],
    })
    expect(titles(text)).toEqual(["Read"])
  })

  it("has no way to go on for a book that is not on the phone", () => {
    const menu = bookMenu(book({ readaloud: "NONE" }), {
      statuses: STATUSES,
      available: ["readaloud"],
    })
    expect(titles(menu)).toEqual(["Reading Status", "Download"])
  })

  it("puts several downloads into a menu of their own, by name", () => {
    const several = book({
      ebook: "DOWNLOADED",
      audiobook: "DOWNLOADING",
      readaloud: "NONE",
    })
    const available: Format[] = ["ebook", "audiobook", "readaloud"]
    expect(titles(bookMenu(several, { statuses: [], available }))).toEqual([
      "Read",
      "Downloads",
    ])
    expect(titles(downloadEntries(several, available))).toEqual([
      "Remove Ebook",
      "Cancel Audiobook",
      "Download Readaloud",
    ])
  })

  it("does not fetch the parts of a readaloud that is on the phone", () => {
    const [ebook, readaloud] = downloadEntries(
      book({ ebook: "NONE", readaloud: "DOWNLOADED" }),
      ["ebook", "readaloud"],
    )
    expect(ebook?.disabled).toBe(true)
    expect(readaloud).toMatchObject({ destructive: true })
  })

  it("has what the page's buttons do not do in the page's own menu, all of it in sight", () => {
    const sections = pageMenu(book({ readaloud: "DOWNLOADED" }), {
      statuses: STATUSES,
      available: ["readaloud"],
    })
    expect(sections.map(({ title }) => title)).toEqual([
      "Reading Status",
      "Downloads",
    ])
    expect(sections.map(({ entries }) => titles(entries))).toEqual([
      ["To Read", "Reading"],
      ["Remove Download"],
    ])
    expect(sections[0]?.entries.map(({ on }) => on === true)).toEqual([
      false,
      true,
    ])
    // Without anything to choose the page has no such menu.
    expect(pageMenu(book({}), { statuses: [], available: [] })).toEqual([])
  })

  it("ticks the status that the book has", () => {
    const [first, second] = statusEntries(book({}), STATUSES)
    expect(first?.on).toBeUndefined()
    expect(second?.on).toBe(true)
  })

  it("finds an entry by its id, also inside another", () => {
    const menu = bookMenu(book({}), { statuses: STATUSES, available: [] })
    expect(entryOf(menu, "status-s1")?.title).toBe("To Read")
    expect(entryOf(menu, "nothing")).toBeUndefined()
  })

  it("writes the server's own status like the app's other names, and no other", () => {
    expect(statusName("To read")).toBe("To Read")
    expect(statusName("Reading")).toBe("Reading")
    expect(statusName("Lent to a friend")).toBe("Lent to a friend")
  })
})
