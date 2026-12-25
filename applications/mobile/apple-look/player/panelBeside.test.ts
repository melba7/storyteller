// LOFI-FORK: tests for the panel beside a player (see FORK.md).
import { describe, expect, it } from "vitest"

import { type PanelFacts, chosenBy, panelBeside } from "./panelBeside"

type Panel = "queue" | "chapters" | "transcript"

const facts = (some: Partial<PanelFacts<Panel>> = {}): PanelFacts<Panel> => ({
  beside: true,
  chosen: null,
  last: null,
  first: "queue",
  has: () => true,
  ...some,
})

describe("the panel beside a player", () => {
  it("is there from the start on the open phone, and the picture on the closed one", () => {
    expect(panelBeside(facts())).toBe("queue")
    expect(panelBeside(facts({ beside: false }))).toBe("art")
  })

  it("is the picture the first time when there is nothing to show", () => {
    expect(panelBeside(facts({ first: null }))).toBe("art")
  })

  it("is the one that stood there the last time, also when that was the picture", () => {
    expect(panelBeside(facts({ last: "transcript" }))).toBe("transcript")
    expect(panelBeside(facts({ last: "art" }))).toBe("art")
  })

  it("is the first guess again when the last one has nothing for what plays now", () => {
    const has = (panel: Panel) => panel !== "transcript"
    expect(panelBeside(facts({ last: "transcript", has }))).toBe("queue")
    expect(panelBeside(facts({ last: "transcript", has, first: null }))).toBe(
      "art",
    )
  })

  it("stays through a fold when a finger opened it", () => {
    for (const beside of [true, false]) {
      expect(panelBeside(facts({ beside, chosen: "chapters" }))).toBe(
        "chapters",
      )
    }
  })

  it("is gone after folding when it stood there only because there was room", () => {
    const open = facts({ last: "chapters" })
    expect(panelBeside(open)).toBe("chapters")
    expect(panelBeside({ ...open, beside: false })).toBe("art")
  })

  it("stays closed once a finger closed it on the open phone", () => {
    const chosen = chosenBy<Panel>("art", true)
    expect(panelBeside(facts({ chosen, last: "queue" }))).toBe("art")
    expect(panelBeside(facts({ chosen, beside: false }))).toBe("art")
  })

  it("comes back with the room after it was closed on the closed phone", () => {
    const chosen = chosenBy<Panel>("art", false)
    expect(panelBeside(facts({ chosen, beside: false }))).toBe("art")
    expect(panelBeside(facts({ chosen, last: "queue" }))).toBe("queue")
  })
})
