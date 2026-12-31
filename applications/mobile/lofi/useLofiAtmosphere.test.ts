// LOFI-FORK: tests for how often the pages ask for the sounds' state (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useLofiAtmosphere } from "./useLofiAtmosphere"

const phone = vi.hoisted(() => ({
  onScreen: true,
  getStatus: vi.fn(() => Promise.resolve({ sentence: 1 })),
}))

/** One effect of one page. React is a small stand-in here, so the hook is only a function. */
const page = vi.hoisted(() => ({
  deps: undefined as readonly unknown[] | undefined,
  end: undefined as (() => void) | undefined,
}))

vi.mock("react", () => ({
  useCallback: (run: unknown) => run,
  useState: (first: unknown) => [first, () => {}],
  useEffect: (
    run: () => (() => void) | undefined,
    [, ...deps]: readonly unknown[],
  ) => {
    // The first one is the function that asks, which React keeps.
    if (page.deps?.every((each, at) => each === deps[at])) return
    page.end?.()
    page.deps = deps
    page.end = run()
  },
}))
vi.mock("@/hooks/useIsNotBackground", () => ({
  useIsNotBackground: () => phone.onScreen,
}))
vi.mock("@/logger", () => ({ logger: { error: vi.fn() } }))
vi.mock("@/modules/lofi-score", () => ({
  LofiScore: { getStatus: phone.getStatus },
}))

const drawn = useLofiAtmosphere
const asks = () => phone.getStatus.mock.calls.length

describe("asking for the sounds' state", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    page.deps = page.end = undefined
    phone.onScreen = true
    phone.getStatus.mockClear()
  })
  afterEach(() => {
    page.end?.()
    vi.useRealTimers()
  })

  it("goes on while the page is seen", () => {
    drawn(1500)
    expect(asks()).toBe(1)
    vi.advanceTimersByTime(15_000)
    expect(asks()).toBe(11)
  })

  it("rests while the phone is locked, and asks at once when it is not", () => {
    drawn(1500)
    phone.onScreen = false
    drawn(1500)
    vi.advanceTimersByTime(3_600_000)
    expect(asks()).toBe(1)

    phone.onScreen = true
    drawn(1500)
    expect(asks()).toBe(2)
  })

  it("goes on in the pocket for a book whose sounds may still come", () => {
    drawn(15_000, true)
    phone.onScreen = false
    drawn(15_000, true)
    vi.advanceTimersByTime(60_000)
    expect(asks()).toBeGreaterThanOrEqual(5)
  })
})
