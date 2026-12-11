import { describe, expect, it } from "vitest"

import {
  NOTE_MAX_SCALE,
  noteSlotHeight,
  noteToShow,
  slotKeepsHeight,
} from "./noteSlot"

const none = {
  ask: false,
  skipped: false,
  missed: false,
  notice: null,
  status: "",
}

describe("noteToShow", () => {
  it("shows nothing when there is nothing to say", () => {
    expect(noteToShow(none)).toBe("none")
  })

  it("puts Skipped ad first, since it is gone in six seconds and the question stays", () => {
    expect(
      noteToShow({
        ask: true,
        skipped: true,
        missed: true,
        notice: "Hello",
        status: "3 ads found",
      }),
    ).toBe("skipped")
  })

  it("then the question, because it needs an answer", () => {
    expect(
      noteToShow({
        ...none,
        ask: true,
        missed: true,
        notice: "Hello",
        status: "3 ads found",
      }),
    ).toBe("ask")
  })

  it("then the missed-ad note", () => {
    expect(
      noteToShow({
        ...none,
        missed: true,
        notice: "Hello",
        status: "3 ads found",
      }),
    ).toBe("missed")
  })

  it("then the plain notice, above the status line", () => {
    expect(noteToShow({ ...none, notice: "Hello", status: "3 ads" })).toBe(
      "notice",
    )
  })

  it("falls back to the quiet status line", () => {
    expect(noteToShow({ ...none, status: "3 ads found" })).toBe("status")
  })

  it("treats an empty notice as no notice", () => {
    expect(noteToShow({ ...none, notice: "", status: "x" })).toBe("status")
  })
})

describe("noteSlotHeight", () => {
  it("fits two lines of the note text plus its padding at normal text size", () => {
    expect(noteSlotHeight(1)).toBe(56)
  })

  it("grows with large text up to the cap the notes allow", () => {
    expect(noteSlotHeight(1.1)).toBe(60)
    expect(noteSlotHeight(3)).toBe(noteSlotHeight(NOTE_MAX_SCALE))
  })

  it("never goes under the normal height", () => {
    expect(noteSlotHeight(0.8)).toBe(56)
  })
})

describe("slotKeepsHeight", () => {
  it("keeps the fixed height in the upright layout", () => {
    expect(slotKeepsHeight(false)).toBe(true)
  })

  it("collapses while empty in the side-by-side layout", () => {
    expect(slotKeepsHeight(true)).toBe(false)
  })
})
