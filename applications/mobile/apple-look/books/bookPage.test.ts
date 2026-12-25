// LOFI-FORK: what a book's page says (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import {
  downloadLook,
  factsLine,
  infoRows,
  peopleInOneLine,
  peopleLinks,
  pillWords,
} from "./bookPage"
import { type Format, isReadaloud } from "./carryOn"

// The real API pulls in React Native, which cannot load outside the app.
vi.mock("@/store/localApi", () => ({ localApi: {} }))

type Book = Parameters<typeof infoRows>[0]
type FactsOf = Parameters<typeof factsLine>[0]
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
    tags: [],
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
    expect(pillWords({ way: "listen" }, begun)).toBe("Resume · 6h left")
    expect(pillWords({ way: "listen" }, { fraction: 0.35 })).toBe(
      "Resume · 35%",
    )
    expect(pillWords({ way: "read" }, begun)).toBe("Read · 35%")
  })

  it("says as much of it as a pill in the cover's column has room for", () => {
    const begun = { fraction: 0.35, left: 43_000 }
    const listen = { way: "listen" } as const
    const inColumn = (width: number, scale = 1.118) =>
      pillWords(listen, begun, { width, scale })
    // Upright and open, on the closed phone's side, and with a pill that is alone in its column.
    expect(inColumn(248 - 58)).toBe("Resume · 35%")
    expect(inColumn(182 - 58)).toBe("Resume")
    expect(inColumn(248)).toBe("Resume · 12h left")
    // Large words need more room.
    expect(inColumn(248 - 58, 2)).toBe("Resume")
    expect(pillWords(listen, null, { width: 124, scale: 1 })).toBe("Listen")
  })
})

describe("the pill for the downloads", () => {
  it("is not there for a book with nothing to download", () => {
    expect(downloadLook({}, [])).toBeNull()
  })

  it("says whether something is on the phone", () => {
    expect(downloadLook(files({ ebook: "NONE" }), ["ebook"])).toEqual({
      label: "Download",
    })
    expect(
      downloadLook(files({ ebook: "DOWNLOADED", audiobook: "NONE" }), [
        "ebook",
        "audiobook",
      ]),
    ).toEqual({ label: "On Phone", here: true })
  })

  it("offers another try after one that failed", () => {
    expect(downloadLook(files({ ebook: "ERROR" }), ["ebook"])).toEqual({
      label: "Try Again",
      failed: true,
    })
    expect(
      downloadLook(files({ ebook: "ERROR", audiobook: "DOWNLOADED" }), [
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
    expect(factsLine(book() as FactsOf, [])).toEqual({ words: [] })
    expect(infoRows(book())).toEqual([])
    expect(infoRows(book({ ebook: {} }))).toEqual([
      { label: "Format", value: "Ebook" },
    ])
  })

  it("name the kind, what is on the phone and how the book stands with Mo", () => {
    const status = { uuid: "s1", name: "Reading" }
    const here = { downloadStatus: "DOWNLOADED" }
    const line = (more: object, available: Format[] = []) =>
      factsLine(book({ status, ...more }) as FactsOf, available)
    expect(line({ readaloud: here, audiobook: AUDIO }, ["readaloud"])).toEqual({
      words: ["Readaloud", "On Phone", "Reading"],
    })
    expect(line({ audiobook: here }, ["audiobook"]).words).toEqual([
      "Audiobook",
      "On Phone",
      "Reading",
    ])
    expect(
      line({ ebook: here, status: { uuid: "s2", name: "To read" } }, ["ebook"])
        .words,
    ).toEqual(["Ebook", "On Phone", "To Read"])
  })

  it("say how far a download is, unless the white pill does", () => {
    const loads = { downloadStatus: "DOWNLOADING", downloadProgress: 42 }
    const here = { downloadStatus: "DOWNLOADED" }
    const line = (more: object) =>
      factsLine(book(more) as FactsOf, ["ebook", "audiobook"])
    expect(line({ ebook: here, audiobook: loads })).toEqual({
      words: ["Audiobook", "Downloading 42%"],
      part: expect.closeTo(0.42),
    })
    expect(
      line({ ebook: here, audiobook: { downloadStatus: "QUEUED" } }),
    ).toEqual({ words: ["Audiobook", "Waiting to Download"], part: 0 })
    // Nothing of the book is here yet, so the pill fetches it and says so.
    expect(line({ audiobook: loads })).toEqual({ words: ["Audiobook"] })
  })

  it("lead to the series, the collections and the tags", () => {
    const rows = infoRows(
      book({
        series: [{ uuid: "s1", name: "The River Books", position: 2.5 }],
        collections: [{ uuid: "c1", name: "Winter" }],
        tags: [
          { uuid: "t1", name: "Sea" },
          { uuid: "t2", name: "Fantasy" },
        ],
        publicationDate: "2019-04-02T00:00:00.000Z",
        audiobook: AUDIO,
        ebook: {},
      }),
    )
    expect(rows.map(({ label, value }) => `${label}: ${value}`)).toEqual([
      "Series: The River Books, Book 2.5",
      "Collection: Winter",
      "Tags: Sea, Fantasy",
      "Length: 11h 20m",
      "Format: Audiobook and Ebook",
      "Published: 2019",
    ])
    expect(rows[0]?.links).toEqual([
      {
        group: "series",
        uuid: "s1",
        name: "The River Books, Book 2.5",
        said: "Open series The River Books, book 2.5",
      },
    ])
    expect(rows[2]?.links?.map(({ said }) => said)).toEqual([
      "Open tag Sea",
      "Open tag Fantasy",
    ])
    expect(rows[3]?.links).toBeUndefined()
  })

  it("lead to the people", () => {
    const { authors, narrators } = peopleLinks({
      authors: [{ uuid: "a1", name: "Mara Ellison" }],
      narrators: [],
    } as unknown as Parameters<typeof peopleLinks>[0])
    expect(authors).toEqual([
      {
        group: "author",
        uuid: "a1",
        name: "Mara Ellison",
        said: "Open author Mara Ellison",
      },
    ])
    expect(narrators).toEqual([])
  })
})

describe("the line of the people", () => {
  it("is one line where both names fit beside each other", () => {
    const line = "Mara Ellison · Read by Theo Grant"
    // The closed phone, the words beside the cover, and half of the open phone.
    for (const width of [342, 344, 353, 319])
      expect(peopleInOneLine(line, width, 1.118)).toBe(true)
    expect(peopleInOneLine(line, 342, 1.8)).toBe(false)
    const long =
      "Wilhelmina Featherstonehaugh-Cholmondeley · Read by Priya Nair, Theo Grant"
    expect(peopleInOneLine(long, 342, 1.118)).toBe(false)
  })
})
