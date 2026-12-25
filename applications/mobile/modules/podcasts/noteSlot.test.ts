import { describe, expect, it } from "vitest"

import { adFindingMoves, noteToShow } from "./noteSlot"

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

describe("adFindingMoves", () => {
  it("is true only while the phone or the Mac is at it", () => {
    for (const line of [
      "Getting ready to find ads…",
      "Checking the start for ads…",
      "Finding ads… 40%",
    ]) {
      expect(adFindingMoves(line)).toBe(true)
    }
    // What it came to stands in the "…" menu, not between the times.
    for (const line of [
      "",
      "3 ads found",
      "No ads found",
      "Your Mac's marks",
      "Finding ads stopped",
    ]) {
      expect(adFindingMoves(line)).toBe(false)
    }
  })
})
