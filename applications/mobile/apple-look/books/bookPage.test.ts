// LOFI-FORK: what a book's page says (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import {
  downloadLook,
  factsLine,
  infoRows,
  isReadaloud,
  pillWords,
} from "./bookPage"
import { type Format } from "./carryOn"

// The real API pulls in React Native, which cannot load outside the app.
vi.mock("@/store/localApi", () => ({ localApi: {} }))

type Book = Parameters<typeof infoRows>[0]
type Files = Parameters<typeof downloadLook>[0]
type State = "NONE" | "ERROR" | "QUEUED" | "DOWNLOADING" | "DOWNLOADED"

const files = (
  states: Partial<Record<Format, State>>,
  downloadProgress = 0,
): Files =>
  Object.fromEntries(
    Object.entries(states).map(([format, downloadStatus]) => [
      format,
      { downloadStatus, downloadProgress },
    ]),
  )

function book(more: object = {}): Book {
  return {
    series: [],
    collections: [],
    publicationDate: null,
    ebook: null,
    audiobook: null,
    readaloud: null,
    ...more,
  } as unknown as Book
}

describe("the white pill", () => {
  it("says what a tap does with a book that is not begun", () => {
    expect(pillWords({ way: "listen" }, null)).toBe("Listen")
    expect(pillWords({ way: "read" }, null)).toBe("Read")
  })

  it("says how much is left of one that is begun", () => {
    const begun = { fraction: 0.35, left: 21_600 }
    expect(pillWords({ way: "listen" }, begun)).toBe("Resume · 6 h left")
    expect(pillWords({ way: "listen" }, { fraction: 0.35 })).toBe(
      "Resume · 35%",
    )
    expect(pillWords({ way: "read" }, begun)).toBe("Read · 35%")
  })
})

describe("the pill for the downloads", () => {
  it("is not there for a book with nothing to download", () => {
    expect(downloadLook({}, [])).toBeNull()
  })

  it("says whether something is on the phone", () => {
    expect(downloadLook(files({ ebook: "ERROR" }), ["ebook"])).toEqual({
      label: "Download",
    })
    expect(
      downloadLook(files({ ebook: "DOWNLOADED", audiobook: "NONE" }), [
        "ebook",
        "audiobook",
      ]),
    ).toEqual({ label: "On Phone", here: true })
  })

  it("says how far the running one is, before one that waits", () => {
    const both = files({ ebook: "QUEUED", audiobook: "DOWNLOADING" }, 12.4)
    expect(downloadLook(both, ["ebook", "audiobook"])).toEqual({
      label: "12%",
      part: expect.closeTo(0.124),
    })
    expect(downloadLook(files({ ebook: "QUEUED" }), ["ebook"])).toEqual({
      label: "Waiting",
      part: 0,
    })
    expect(
      downloadLook(files({ ebook: "DOWNLOADING" }, NaN), ["ebook"]),
    ).toEqual({ label: "0%", part: 0 })
  })
})

describe("a readaloud", () => {
  it("is one once its words and its sound belong together, or on the phone", () => {
    expect(isReadaloud(book({ readaloud: { status: "ALIGNED" } }))).toBe(true)
    expect(
      isReadaloud(
        book({ readaloud: { status: null, downloadStatus: "DOWNLOADED" } }),
      ),
    ).toBe(true)
    expect(
      isReadaloud(
        book({ readaloud: { status: "PROCESSING", downloadStatus: "NONE" } }),
      ),
    ).toBe(false)
    expect(isReadaloud(book())).toBe(false)
  })
})

describe("the facts and the information", () => {
  const AUDIO = {
    manifest: { readingOrder: [{ href: "a.mp3", duration: 40_800 }] },
  }

  it("say only what is known", () => {
    expect(factsLine(book({ ebook: {} }))).toEqual([])
    expect(infoRows(book())).toEqual([])
    expect(infoRows(book({ ebook: {} }))).toEqual([
      { label: "Format", value: "Ebook" },
    ])
  })

  it("name the kind and the length", () => {
    expect(factsLine(book({ audiobook: AUDIO }))).toEqual([
      "Audiobook",
      "11 hr 20 min",
    ])
    expect(
      factsLine(book({ audiobook: AUDIO, readaloud: { status: "ALIGNED" } })),
    ).toEqual(["Readaloud", "11 hr 20 min"])
  })

  it("lead to the series and the collections", () => {
    const rows = infoRows(
      book({
        series: [
          { uuid: "s1", name: "The River Books", position: 2.5 },
          { uuid: "s2", name: "Harbour Tales", position: null },
        ],
        collections: [{ uuid: "c1", name: "Winter" }],
        publicationDate: "2019-04-02T00:00:00.000Z",
        audiobook: AUDIO,
        ebook: {},
      }),
    )
    expect(rows.map(({ label, value }) => `${label}: ${value}`)).toEqual([
      "Series: The River Books, Book 2.5",
      "Series: Harbour Tales",
      "Collection: Winter",
      "Length: 11 hr 20 min",
      "Format: Audiobook and Ebook",
      "Published: 2019",
    ])
    expect(rows[0]?.link).toEqual({ group: "series", uuid: "s1" })
    expect(rows[3]?.link).toBeUndefined()
  })
})
