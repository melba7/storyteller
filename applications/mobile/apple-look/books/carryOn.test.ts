// LOFI-FORK: which way a book goes on, by ear or by eye (see FORK.md).
import { describe, expect, it } from "vitest"

import { type Format, type OpenBook, carryOn } from "./carryOn"

const READER = {
  href: "OEBPS/c2.xhtml",
  type: "application/xhtml+xml",
  locations: { position: 12, totalProgression: 0.2 },
}
const VOICE = {
  href: "OEBPS/c2.xhtml",
  type: "application/xhtml+xml",
  locations: { fragments: ["s14"], totalProgression: 0.2 },
}
const AUDIO = {
  href: "two.mp3",
  type: "audio/mpeg",
  locations: { fragments: ["t=31"], position: 2, totalProgression: 0.2 },
}

function book(onPhone: Format[], locator?: object): OpenBook {
  const format = (name: Format) => ({
    downloadStatus: onPhone.includes(name) ? "DOWNLOADED" : "NONE",
  })
  return {
    ebook: format("ebook"),
    audiobook: format("audiobook"),
    readaloud: format("readaloud"),
    position: locator ? { locator } : null,
  } as unknown as OpenBook
}

describe("carryOn", () => {
  it("offers nothing for a book that is not on the phone", () => {
    expect(carryOn(book([]))).toBeNull()
    expect(carryOn(book([], READER))).toBeNull()
  })

  it("goes on listening where the voice left the book, with the text as the other way", () => {
    expect(carryOn(book(["readaloud"], VOICE))).toEqual({
      now: { way: "listen", format: "readaloud" },
      other: { way: "read", format: "readaloud" },
    })
    expect(carryOn(book(["ebook", "audiobook"], AUDIO))).toEqual({
      now: { way: "listen", format: "audiobook" },
      other: { way: "read", format: "ebook" },
    })
  })

  it("goes on reading where the reader left the book", () => {
    expect(carryOn(book(["readaloud"], READER))).toEqual({
      now: { way: "read", format: "readaloud" },
      other: { way: "listen", format: "readaloud" },
    })
  })

  it("listens to a book that was never opened, when its sound is on the phone", () => {
    expect(carryOn(book(["readaloud"]))?.now.way).toBe("listen")
    expect(carryOn(book(["ebook"]))?.now.way).toBe("read")
  })

  it("offers one way when only one is on the phone, however the book was left", () => {
    expect(carryOn(book(["audiobook"], READER))).toEqual({
      now: { way: "listen", format: "audiobook" },
    })
    expect(carryOn(book(["ebook"], AUDIO))).toEqual({
      now: { way: "read", format: "ebook" },
    })
  })

  it("takes the readaloud before the files it was made of", () => {
    expect(
      carryOn(book(["ebook", "audiobook", "readaloud"]))?.now.format,
    ).toBe("readaloud")
  })
})
