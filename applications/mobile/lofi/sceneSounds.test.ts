// LOFI-FORK: which books have scene sounds, and asking the Mac for more (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  ARRIVAL_MARGIN,
  type MacStatus,
  sceneSoundsFor,
  changeRequests,
  macLine,
  needsLook,
  openRequests,
  parseMacStatus,
  parseRequests,
  requestsText,
  soundsSummary,
} from "./sceneSounds"

const NOW = Date.parse("2026-12-25T20:00:00Z")
const at = (iso: string) => Math.floor(Date.parse(iso) / 1000)

const FILE = JSON.stringify({
  version: 1,
  writtenAt: "2026-12-25T19:50:00Z",
  mac: {
    checkedAt: "2026-12-25T19:50:00Z",
    working: true,
    checksEveryMinutes: 30,
  },
  books: [
    {
      uuid: "hell",
      title: "A Short Stay in Hell",
      state: "ready",
      requested: false,
      scoredAt: "2026-12-24T06:16:00Z",
      version: "a6",
    },
    {
      uuid: "dune",
      title: "Dune_ Book One",
      state: "making",
      requested: true,
      progress: 0.42,
    },
    {
      uuid: "kafka",
      title: "The Trial",
      state: "stuck",
      requested: true,
      problem: "Claude on your Mac is signed out.",
    },
    { uuid: "odd", title: "x", state: "exploded" },
  ],
})

const status = parseMacStatus(FILE) as MacStatus
const synced = {
  name: "LofiMusic",
  syncing: false,
  lastSync: at("2026-12-25T19:00:00Z"),
  lastFullSync: at("2026-12-25T19:00:00Z"),
}

describe("the Mac's status file", () => {
  it("reads books, times and the Mac's own state, and leaves out what it can't use", () => {
    expect(status.books.map((b) => b.uuid)).toEqual(["hell", "dune", "kafka"])
    expect(status.books[1]?.title).toBe("Dune: Book One")
    expect(status.checkedAt).toBe(at("2026-12-25T19:50:00Z"))
    expect(status.working).toBe(true)
  })

  it("is nothing when it is broken or another version", () => {
    expect(parseMacStatus("{nope")).toBeNull()
    expect(parseMacStatus(JSON.stringify({ version: 2, books: [] }))).toBeNull()
  })
})

describe("what a book's page says", () => {
  it("says a scored book that reached the phone has scene sounds, and when they were made", () => {
    const shown = sceneSoundsFor("hell", status, [], synced, false, NOW)
    expect(shown).toEqual({
      kind: "ready",
      label: "Scene Sounds",
      detail: "Made 2 days ago.",
    })
  })

  it("says sounds are on their way while the phone has not looked since they were made", () => {
    const early = { ...synced, lastFullSync: at("2026-12-24T06:17:00Z") }
    expect(sceneSoundsFor("hell", status, [], early, false, NOW).kind).toBe(
      "arriving",
    )
    expect(sceneSoundsFor("hell", status, [], early, true, NOW).label).toBe(
      "Newer Scene Sounds on Their Way",
    )
    const later = {
      ...synced,
      lastFullSync: at("2026-12-24T06:16:00Z") + ARRIVAL_MARGIN,
    }
    expect(sceneSoundsFor("hell", status, [], later, false, NOW).kind).toBe(
      "ready",
    )
  })

  it("shows how far the Mac has got", () => {
    expect(sceneSoundsFor("dune", status, [], synced, false, NOW)).toEqual({
      kind: "making",
      label: "Making Scene Sounds, 42%",
      progress: 0.42,
    })
  })

  it("gives the reason a book stopped", () => {
    const shown = sceneSoundsFor("kafka", status, [], synced, false, NOW)
    expect(shown).toMatchObject({
      kind: "stuck",
      detail: "Claude on your Mac is signed out.",
    })
  })

  it("waits for the Mac after asking, with when it last checked", () => {
    const asked = [{ uuid: "new", title: "New", askedAt: 1 }]
    const shown = sceneSoundsFor("new", status, asked, synced, false, NOW)
    expect(shown).toEqual({
      kind: "waiting",
      label: "Waiting for Your Mac",
      detail: "Your Mac is making scene sounds now.",
    })
  })

  it("trusts the phone's own track for a book the Mac doesn't list", () => {
    expect(sceneSoundsFor("redwood", status, [], synced, true, NOW).kind).toBe(
      "ready",
    )
    expect(sceneSoundsFor("redwood", status, [], synced, false, NOW).kind).toBe(
      "none",
    )
  })
})

describe("the Mac's line", () => {
  it("asks whether the Mac is on when it has been quiet for hours", () => {
    const quiet = {
      ...status,
      working: false,
      checkedAt: at("2026-12-25T14:00:00Z"),
    }
    expect(macLine(quiet, NOW)).toBe(
      "Your Mac last checked 6 hours ago. Is it on and awake?",
    )
    expect(
      macLine({ ...quiet, checkedAt: at("2026-12-25T19:55:00Z") }, NOW),
    ).toBe("Your Mac checked 5 minutes ago.")
    expect(macLine(null, NOW)).toContain("hasn't reported yet")
  })
})

describe("requests", () => {
  it("adds a book once, takes it out, and drops what the Mac finished", () => {
    const one = changeRequests([], { uuid: "dune", title: "Dune" }, true, 5)
    expect(
      changeRequests(one, { uuid: "dune", title: "Dune" }, true, 9),
    ).toEqual(one)
    expect(
      changeRequests(one, { uuid: "dune", title: "Dune" }, false, 9),
    ).toEqual([])
    const done = changeRequests(one, { uuid: "hell", title: "Hell" }, true, 6)
    expect(openRequests(done, status).map((r) => r.uuid)).toEqual(["dune"])
  })

  it("reads back what it writes, and a broken file as none", () => {
    const list = [{ uuid: "dune", title: "Dune", askedAt: 5 }]
    expect(
      parseRequests({ status: "found", text: requestsText(list) }),
    ).toEqual(list)
    expect(parseRequests({ status: "found", text: "{" })).toEqual([])
    expect(parseRequests({ status: "missing" })).toEqual([])
  })
})

describe("looking at the folder by itself", () => {
  it("looks when a ready book has not reached the phone, and not while it is looking", () => {
    const early = { ...synced, lastFullSync: at("2026-12-24T06:00:00Z") }
    expect(needsLook(status, early)).toBe(true)
    expect(needsLook(status, { ...early, syncing: true })).toBe(false)
    expect(needsLook(status, synced)).toBe(false)
  })

  it("does not take a look that failed, or left files behind, for one that brought the sounds", () => {
    const { lastFullSync: _none, ...failed } = synced
    expect(needsLook(status, failed)).toBe(true)
    expect(sceneSoundsFor("hell", status, [], failed, false, NOW).kind).toBe(
      "arriving",
    )
  })
})

describe("the summary at the top of the sounds settings", () => {
  it("counts the books and says what is going on", () => {
    expect(soundsSummary(status, synced)).toBe(
      "1 book has scene sounds. 1 more on the way.",
    )
    expect(soundsSummary(status, null)).toContain("Pick the sounds folder")
    const calm = { ...status, books: status.books.slice(0, 1) }
    expect(soundsSummary(calm, synced)).toBe(
      "1 book has scene sounds. All up to date.",
    )
  })
})
