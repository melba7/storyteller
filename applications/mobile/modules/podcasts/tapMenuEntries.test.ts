// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
import { describe, expect, it } from "vitest"

import { tapMenuEntries } from "./tapMenuEntries"

describe("tapMenuEntries", () => {
  it("keeps the title, the symbol, the tick and what an entry does", () => {
    expect(
      tapMenuEntries([
        { id: "a", title: "Read", state: "on" },
        { id: "b", title: "To read", state: "off" },
        { title: "Delete", image: "trash", attributes: { destructive: true } },
        { id: "c", title: "Download ebook", attributes: { disabled: true } },
      ]),
    ).toEqual([
      { id: "a", title: "Read", on: true },
      { id: "b", title: "To read" },
      { id: "Delete", title: "Delete", icon: "trash", destructive: true },
      { id: "c", title: "Download ebook", disabled: true },
    ])
  })

  it("leaves hidden entries out", () => {
    expect(
      tapMenuEntries([
        { id: "a", title: "Read", attributes: { hidden: true } },
        { id: "b", title: "To read" },
      ]),
    ).toEqual([{ id: "b", title: "To read" }])
  })

  it("puts an entry's own entries behind it, or in place when they are inline", () => {
    const inside = [{ id: "x", title: "Ebook" }]
    expect(
      tapMenuEntries([
        { id: "a", title: "Downloads", subactions: inside },
        { id: "b", title: "", displayInline: true, subactions: inside },
        { id: "c", title: "No entries", subactions: [] },
      ]),
    ).toEqual([
      { id: "a", title: "Downloads", entries: inside },
      { id: "b", title: "", entries: inside, drawn: "section" },
      { id: "c", title: "No entries" },
    ])
  })
})
