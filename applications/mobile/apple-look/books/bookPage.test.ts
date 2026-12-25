// LOFI-FORK: what a book's page says (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { spokenLength } from "@/modules/podcasts/lengths"

import {
  downloadLook,
  downloadWords,
  factsLine,
  howFar,
  infoRows,
  peopleLinks,
  pillWords,
  wordsIn,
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
  it("says only what a tap does, so that it has one width in every window", () => {
    expect(pillWords({ way: "listen" }, false)).toBe("Listen")
    expect(pillWords({ way: "listen" }, true)).toBe("Resume")
    expect(pillWords({ way: "read" }, false)).toBe("Read")
    expect(pillWords({ way: "read" }, true)).toBe("Read")
  })

  it("says that it is downloading from the first moment on", () => {
    // For a large book over a slow line "0%" alone stood there for seconds.
    expect(downloadWords({ label: "0%", part: 0 })).toBe("Downloading · 0%")
    expect(downloadWords({ label: "42%", part: 0.42 })).toBe(
      "Downloading · 42%",
    )
    expect(downloadWords({ label: "Waiting", part: 0 })).toBe("Waiting")
    expect(downloadWords({ label: "Try Again", failed: true })).toBe(
      "Try Again",
    )
  })

  it("says as much of a download as there is room for in the cover's column", () => {
    const choices = ["Downloading · 42%", "42%"] as const
    const inColumn = (width: number, scale = 1.118) =>
      wordsIn({ width, scale }, choices)
    expect(inColumn(248)).toBe("Downloading · 42%")
    expect(inColumn(182)).toBe("42%")
    // Large words need more room.
    expect(inColumn(248, 2)).toBe("42%")
  })
})

describe("how far one is", () => {
  const begun = { fraction: 0.35, left: 29_700 }

  it("is the time that is left where one listens, as Home's card says it", () => {
    expect(howFar("listen", begun)).toBe("8h\u00a015m\u00a0left")
    expect(howFar("listen", begun, spokenLength)).toBe(
      "8\u00a0hours\u00a015\u00a0minutes\u00a0left",
    )
  })

  it("is per cent where one reads, and where the phone doesn't know how long it goes on", () => {
    expect(howFar("read", begun)).toBe("35%\u00a0read")
    expect(howFar("listen", { fraction: 0.35 })).toBe("35%\u00a0read")
    expect(howFar("listen", { fraction: 1, left: 20 })).toBe("100%\u00a0read")
  })

  it("is nothing for a book that is not begun or that is read", () => {
    expect(howFar("listen", null)).toBeNull()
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
    ).toEqual({ label: "Downloaded", here: true })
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
    ).toEqual({ label: "Downloaded", here: true })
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
    expect(factsLine(book() as FactsOf, [], null)).toEqual({ words: [] })
    expect(infoRows(book())).toEqual([])
    expect(infoRows(book({ ebook: {} }))).toEqual([
      { label: "Format", value: "Ebook" },
    ])
  })

  it("name the kind, what is on the phone and how the book stands with Mo", () => {
    const status = { uuid: "s1", name: "Reading" }
    const here = { downloadStatus: "DOWNLOADED" }
    const line = (more: object, available: Format[] = []) =>
      factsLine(book({ status, ...more }) as FactsOf, available, null)
    expect(line({ readaloud: here, audiobook: AUDIO }, ["readaloud"])).toEqual({
      words: ["Readaloud", "Downloaded", "Reading"],
    })
    expect(line({ audiobook: here }, ["audiobook"]).words).toEqual([
      "Audiobook",
      "Downloaded",
      "Reading",
    ])
    expect(
      line({ ebook: here, status: { uuid: "s2", name: "To read" } }, ["ebook"])
        .words,
    ).toEqual(["Ebook", "Downloaded", "To Read"])
  })

  it("end with how far one is, which the white pill has no room for in any window", () => {
    const here = { downloadStatus: "DOWNLOADED" }
    const line = (more: object, status = "Reading") =>
      factsLine(
        book({ status: { uuid: "s1", name: status }, ...more }) as FactsOf,
        ["readaloud", "ebook"],
        { fraction: 0.27, left: 29_700 },
      ).words
    // "Reading" would say the same with less.
    expect(line({ readaloud: here, audiobook: AUDIO })).toEqual([
      "Readaloud",
      "Downloaded",
      "8h\u00a015m\u00a0left",
    ])
    expect(line({ ebook: here })).toEqual([
      "Ebook",
      "Downloaded",
      "27%\u00a0read",
    ])
    // The reader has put it back there, so both are true.
    expect(line({ ebook: here }, "To read")).toEqual([
      "Ebook",
      "Downloaded",
      "To Read",
      "27%\u00a0read",
    ])
  })

  it("say how far a download is, unless the white pill does", () => {
    const loads = { downloadStatus: "DOWNLOADING", downloadProgress: 42 }
    const here = { downloadStatus: "DOWNLOADED" }
    const line = (more: object) =>
      factsLine(book(more) as FactsOf, ["ebook", "audiobook"], null)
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
      "Format: Audiobook",
      "Length: 11h 20m",
      "Published: 2019",
      "Collection: Winter",
      "Tags: Sea, Fantasy",
    ])
    // One word on the page. VoiceOver reads all that there is of the book.
    expect(rows[1]?.said).toBe("Audiobook and Ebook")
    // What can be many names has a row of its own.
    expect(rows.filter(({ whole }) => whole).map(({ label }) => label)).toEqual(
      ["Collection", "Tags"],
    )
    expect(rows[0]?.links).toEqual([
      {
        group: "series",
        uuid: "s1",
        name: "The River Books, Book 2.5",
        said: "Open series The River Books, book 2.5",
      },
    ])
    expect(rows[5]?.links?.map(({ said }) => said)).toEqual([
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
