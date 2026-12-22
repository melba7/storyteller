// LOFI-FORK: the words for the time left in a book (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { formatTimeHuman } from "@/store/selectors/bookshelfSelectors"

// The real API pulls in React Native, which cannot load outside the app.
vi.mock("@/store/localApi", () => ({ localApi: {} }))

describe("the time left in words", () => {
  it("counts hours and minutes at the listening speed", () => {
    expect(formatTimeHuman(5400)).toBe("1 hr 30 min")
    expect(formatTimeHuman(5400, 2)).toBe("45 min")
    expect(formatTimeHuman(60)).toBe("1 min")
  })

  it("never says that 0 minutes are left while something is", () => {
    expect(formatTimeHuman(59)).toBe("under 1 min")
    expect(formatTimeHuman(80, 2)).toBe("under 1 min")
  })
})
