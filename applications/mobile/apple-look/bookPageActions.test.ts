// LOFI-FORK: what the top of a book's page offers (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  coverTrim,
  downloadEntries,
  downloadPill,
  downloadSquare,
  hasReadaloudBadge,
  listenPill,
  readPill,
  seriesLine,
  statusSymbol,
} from "./bookPageActions"

type Book = Parameters<typeof downloadEntries>[0]
type Status = NonNullable<Book["ebook"]>["downloadStatus"]

function book(
  formats: Partial<
    Record<"ebook" | "audiobook" | "readaloud", Status | [Status, number]>
  >,
): Book {
  return Object.fromEntries(
    Object.entries(formats).map(([format, value]) => {
      const [downloadStatus, downloadProgress] = Array.isArray(value)
        ? value
        : [value, 0]
      return [format, { downloadStatus, downloadProgress }]
    }),
  )
}

const all = ["ebook", "audiobook", "readaloud"] as const

describe("the Listen and Read pills", () => {
  it("offers both for a readaloud on the phone", () => {
    const readaloud = book({ readaloud: "DOWNLOADED", audiobook: "NONE" })
    expect(listenPill(readaloud, 0.35)).toEqual({
      format: "readaloud",
      label: "Listen · 35%",
    })
    expect(readPill(readaloud, 0.35)).toEqual({
      format: "readaloud",
      label: "Read",
    })
  })

  it("offers Listen alone for an audiobook only", () => {
    const audio = book({ audiobook: "DOWNLOADED" })
    expect(listenPill(audio, null)).toEqual({
      format: "audiobook",
      label: "Listen",
    })
    expect(readPill(audio, null)).toBeNull()
  })

  it("offers Read alone for an ebook only, and that says how far one is", () => {
    const ebook = book({ ebook: "DOWNLOADED" })
    expect(listenPill(ebook, 0.5)).toBeNull()
    expect(readPill(ebook, 0.5)).toEqual({
      format: "ebook",
      label: "Read · 50%",
    })
    expect(readPill(ebook, 0.004)?.label).toBe("Read")
  })

  it("offers neither with nothing downloaded", () => {
    const none = book({ ebook: "NONE", audiobook: "DOWNLOADING" })
    expect(listenPill(none, 0.5)).toBeNull()
    expect(readPill(none, 0.5)).toBeNull()
  })

  it("says no percent at the very start", () => {
    const audio = book({ audiobook: "DOWNLOADED" })
    expect(listenPill(audio, 0)?.label).toBe("Listen")
    expect(listenPill(audio, 0.004)?.label).toBe("Listen")
  })
})

describe("downloadSquare", () => {
  it("is not there for a book with nothing to download", () => {
    expect(downloadSquare(book({}), [])).toBeNull()
  })

  it("downloads the only format", () => {
    expect(downloadSquare(book({ ebook: "ERROR" }), ["ebook"])).toEqual({
      menu: false,
      format: "ebook",
      action: "download",
      label: "Download",
      accessibilityLabel: "Download ebook",
      progress: null,
    })
  })

  it("asks to remove the only format once it is on the phone", () => {
    expect(
      downloadSquare(book({ ebook: "DOWNLOADED" }), ["ebook"]),
    ).toMatchObject({
      action: "remove",
      label: "On phone",
      accessibilityLabel: "Remove ebook",
    })
  })

  it("shows how far the only download is, and cancels it", () => {
    expect(
      downloadSquare(book({ audiobook: ["DOWNLOADING", 60.4] }), ["audiobook"]),
    ).toMatchObject({
      action: "cancel",
      label: "60%",
      accessibilityLabel: "Cancel audiobook download",
      progress: 60,
    })
    expect(
      downloadSquare(book({ audiobook: "QUEUED" }), ["audiobook"]),
    ).toMatchObject({ action: "cancel", label: "Queued", progress: 0 })
  })

  it("opens a menu when there are more formats", () => {
    expect(
      downloadSquare(book({ ebook: "NONE", audiobook: "NONE" }), [
        "ebook",
        "audiobook",
      ]),
    ).toEqual({
      menu: true,
      label: "Download",
      accessibilityLabel: "Open download options",
      progress: null,
    })
    expect(
      downloadSquare(book({ ebook: "DOWNLOADED", audiobook: "NONE" }), [
        "ebook",
        "audiobook",
      ])?.label,
    ).toBe("On phone")
  })

  it("shows the running download over a waiting one", () => {
    expect(
      downloadSquare(
        book({ ebook: "QUEUED", audiobook: ["DOWNLOADING", 12] }),
        ["ebook", "audiobook"],
      ),
    ).toMatchObject({ label: "12%", progress: 12 })
  })
})

describe("downloadPill", () => {
  it("is only there with nothing downloaded", () => {
    expect(downloadPill(book({ ebook: "DOWNLOADED" }), ["ebook"])).toBeNull()
    expect(downloadPill(book({}), [])).toBeNull()
  })

  it("says what it does", () => {
    expect(downloadPill(book({ ebook: "NONE" }), ["ebook"])?.label).toBe(
      "Download",
    )
    expect(
      downloadPill(book({ ebook: ["DOWNLOADING", 5] }), ["ebook"])?.label,
    ).toBe("Cancel download")
    expect(
      downloadPill(book({ ebook: ["DOWNLOADING", 5], audiobook: "NONE" }), [
        "ebook",
        "audiobook",
      ])?.label,
    ).toBe("Downloading · 5%")
  })
})

describe("downloadEntries", () => {
  it("names what each format's entry does", () => {
    const some = book({
      ebook: "NONE",
      audiobook: "QUEUED",
      readaloud: "DOWNLOADED",
    })
    expect(downloadEntries(some, all)).toEqual([
      {
        format: "ebook",
        title: "Download ebook",
        action: "download",
        disabled: true,
      },
      {
        format: "audiobook",
        title: "Cancel audiobook download",
        action: "cancel",
        disabled: true,
      },
      {
        format: "readaloud",
        title: "Remove readaloud",
        action: "remove",
        disabled: false,
      },
    ])
  })
})

describe("the words and room around the cover", () => {
  it("knows a readaloud as the cover's badge does", () => {
    expect(hasReadaloudBadge({ readaloud: { status: "ALIGNED" } })).toBe(true)
    expect(
      hasReadaloudBadge({
        readaloud: { status: "CREATED", downloadStatus: "DOWNLOADED" },
      }),
    ).toBe(true)
    expect(hasReadaloudBadge({ readaloud: { status: "CREATED" } })).toBe(false)
    expect(hasReadaloudBadge({ readaloud: null })).toBe(false)
  })

  it("names the series and the place in them", () => {
    expect(seriesLine([])).toBe("")
    expect(
      seriesLine([
        { name: "River Books", position: 2.5 },
        { name: "Loose Ends", position: null },
      ]),
    ).toBe("River Books, book 2.5 · Loose Ends")
  })

  it("takes back the blank above and below the cover", () => {
    const size = { width: 176, height: 267 }
    expect(coverTrim(size, false)).toEqual({ top: 26, bottom: 0 })
    expect(coverTrim(size, true)).toEqual({ top: 45, bottom: 13 })
  })
})

describe("statusSymbol", () => {
  it("tells a book that is read from the button that opens its text", () => {
    expect(statusSymbol("Read")).toBe("finished")
    expect(statusSymbol("To read")).toBe("later")
    expect(statusSymbol("Reading")).toBe("reading")
  })

  it("has one for a status that the server's owner made", () => {
    expect(statusSymbol("Lent to Ada")).toBe("reading")
  })
})
