// LOFI-FORK: which half the tabs show, Books or Podcasts (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import { sectionNow, showSection } from "./section"

beforeEach(() => showSection("podcasts"))

describe("showSection", () => {
  it("changes the half at once", () => {
    showSection("books")
    expect(sectionNow()).toBe("books")
  })
})
