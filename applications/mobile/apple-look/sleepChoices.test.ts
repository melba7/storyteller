// LOFI-FORK: the order of the Books player's sleep times (see FORK.md).
import { describe, expect, it } from "vitest"

import { bookSleepChoices } from "./sleepChoices"

describe("the Books sleep timer's choices", () => {
  it("list the times shortest first and Off last", () => {
    for (const dev of [false, true]) {
      const choices = bookSleepChoices(dev)
      expect(choices.at(-1)).toEqual({ id: "off", title: "Off" })
      const times = choices.slice(0, -1).map((each) => each.ms ?? 0)
      expect(times).toEqual([...times].sort((a, b) => a - b))
      expect(times.every((ms) => ms > 0)).toBe(true)
    }
    expect(bookSleepChoices(false).map((each) => each.title)).toContain(
      "15 min",
    )
  })
})
