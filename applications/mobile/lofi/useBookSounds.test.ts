// LOFI-FORK: tests for the place that a sound check left behind (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useBookSounds } from "./useBookSounds"

const phone = vi.hoisted(() => ({
  restore: vi.fn((..._what: unknown[]) => Promise.resolve()),
  book: "a-1" as string | null,
  format: "readaloud",
  track: null as { bookUuid: string } | null,
}))

/** The effects of one page, in order, with what they last ran for. */
const page = vi.hoisted(() => ({
  at: 0,
  deps: [] as (readonly unknown[] | undefined)[],
}))

vi.mock("react", () => ({
  useCallback: (run: unknown) => run,
  useEffect: (run: () => unknown, deps: readonly unknown[]) => {
    const at = page.at++
    if (page.deps[at]?.every((each, i) => each === deps[i])) return
    page.deps[at] = deps
    run()
  },
}))
vi.mock("expo-router", () => ({ router: {}, useFocusEffect() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }))
vi.mock("@/logger", () => ({ logger: { error: vi.fn() } }))
vi.mock("@/modules/lofi-score/soundCheckRunner", () => ({
  restoreLeftoverPlace: phone.restore,
}))
vi.mock("@/modules/podcasts/routes", () => ({ pushOnce() {} }))
vi.mock("@/modules/readium", () => ({ Storyteller: {} }))
vi.mock("@/store/appState", () => ({
  useAppSelector: (select: () => unknown) => select(),
}))
vi.mock("@/store/selectors/bookshelfSelectors", () => ({
  getCurrentlyPlayingBookUuid: () => phone.book,
  getCurrentlyPlayingFormat: () => phone.format,
  getCurrentTrack: () => phone.track,
}))
vi.mock("./readerFollow", () => ({ readerHidden() {}, readerShown() {} }))
vi.mock("./useBookScore", () => ({ useBookScore() {} }))
vi.mock("./useLofiAtmosphere", () => ({
  useLofiAtmosphere: () => ({
    available: true,
    status: null,
    refresh: () => Promise.resolve(),
  }),
}))

const hook = useBookSounds
function drawn(mode: "audio" | "text") {
  page.at = 0
  return hook(mode)
}
/** Another page of the same book opens. */
function opens() {
  page.deps = []
}

describe("the place before a sound check that the app was closed in the middle of", () => {
  beforeEach(() => {
    opens()
    phone.track = null
    phone.restore.mockClear()
  })

  it("is put back as soon as the book's audio is there, and not before", () => {
    drawn("text")
    // The player knows no files yet: it would leave the place for the next page, an hour later.
    expect(phone.restore).not.toHaveBeenCalled()

    phone.track = { bookUuid: "a-1" }
    drawn("text")
    drawn("text")
    expect(phone.restore).toHaveBeenCalledTimes(1)
    expect(phone.restore.mock.calls[0]?.[2]).toBe("a-1")
  })

  it("waits for its own book's audio", () => {
    phone.track = { bookUuid: "b-2" }
    drawn("audio")
    expect(phone.restore).not.toHaveBeenCalled()
  })
})
