// LOFI-FORK: the room of a page that scrolls (see FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { STRIP } from "@/apple-look/foldRules"

import { readerPlace } from "./readerPlace"
import { isPictureBook, scrollingPage } from "./scrollingPage"

const none = { top: 0, bottom: 0, left: 0, right: 0 }
const open = readerPlace(
  { width: 951, height: 669 },
  { ...none, right: STRIP },
  "trailing",
)
const closed = readerPlace(
  { width: 466, height: 678 },
  { ...none, right: STRIP },
  "trailing",
)

describe("a page that scrolls", () => {
  it("also takes the finger in the sides beside its words, on an open phone", () => {
    expect(open.page).toMatchObject({ left: STRIP, right: STRIP })
    expect(scrollingPage(open)).toEqual({ ...open.page, left: 0, right: 0 })
  })

  it("keeps its room on a phone with one page", () => {
    expect(scrollingPage(closed)).toEqual(closed.page)
  })

  it("keeps its words clear of the strip there", () => {
    const script = readFileSync(
      resolve(__dirname, "../../modules/readium/ios/LofiReaderPage.swift"),
      "utf8",
    )
    expect(script).toContain(
      `--RS__maxLineLength: min(40rem, calc(100vw - ${2 * STRIP}px)) !important;`,
    )
  })
})

describe("a book of pictures", () => {
  it("is told by its layout", () => {
    const manifest = (layout?: string) =>
      ({ metadata: { title: "A book", layout } }) as never
    expect(isPictureBook(manifest("fixed"))).toBe(true)
    expect(isPictureBook(manifest("reflowable"))).toBe(false)
    expect(isPictureBook(manifest())).toBe(false)
    expect(isPictureBook(null)).toBe(false)
  })
})
