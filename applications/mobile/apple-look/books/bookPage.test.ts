// LOFI-FORK: what a book's page says (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import {
  downloadLook,
  factsLine,
  infoRows,
  isReadaloud,
  lowCover,
  overTitle,
  pageCover,
  peopleLinks,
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
    expect(factsLine(book({ ebook: {} }))).toEqual([])
    expect(infoRows(book())).toEqual([])
    expect(infoRows(book({ ebook: {} }))).toEqual([
      { label: "Format", value: "Ebook" },
    ])
  })

  it("name the kind and the length", () => {
    expect(factsLine(book({ audiobook: AUDIO }))).toEqual([
      "Audiobook",
      "11h 20m",
    ])
    expect(
      factsLine(book({ audiobook: AUDIO, readaloud: { status: "ALIGNED" } })),
    ).toEqual(["Readaloud", "11h 20m"])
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

describe("the cover at the top", () => {
  it("has its own shape and leaves room for the words", () => {
    const closed = { width: 342, height: 678 }
    expect(pageCover(closed, "text", false)).toBe(180)
    expect(pageCover(closed, "audio", false)).toBe(227)
    // An iPhone, and the left half of the open phone.
    expect(pageCover({ width: 362, height: 874 }, "text", false)).toBe(180)
    expect(pageCover({ width: 403, height: 669 }, "text", true)).toBe(266)
  })

  it("fills what the bars leave in a low window, and is no poster there", () => {
    // The closed Duo and an iPhone, both on their side, and a window that is lower still.
    expect(lowCover(342, "text")).toBe(180)
    expect(lowCover(342, "audio")).toBe(227)
    expect(lowCover(180, "text")).toBe(120)
    expect(lowCover(90, "text")).toBe(100)
  })
})

describe("overTitle", () => {
  it("puts all words under the fold of the half folded phone held upright", () => {
    // The cover is 270 high and starts at 92, so its buttons end 45 over the fold.
    const head = { top: 92, cover: 270 }
    const buttonsEnd = 92 + 270 + 20 + 48
    expect(buttonsEnd + overTitle(head, 475.5)).toBeCloseTo(487.5)
    expect(overTitle(head, null)).toBe(18)
  })

  it("stays as it is where the buttons reach over the fold themselves", () => {
    expect(overTitle({ top: 200, cover: 270 }, 475.5)).toBe(18)
  })
})
