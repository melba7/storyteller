// LOFI-FORK: what was played last, for the tab bar's one mini player (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { MiniNow } from "./miniRules"

const BOOK = "11111111-1111-4111-8111-111111111111"
const OTHER = "22222222-2222-4222-8222-222222222222"

interface Bookshelf {
  uuid: string | null
  format: string | null
  isPlaying: boolean
}

const fakes = vi.hoisted(() => ({
  bookshelf: { uuid: null, format: null, isPlaying: false } as Bookshelf,
  view: { episode: null as object | null, isPlaying: false },
  links: [] as string[],
  onPhone: true,
  /** What the store has read of a book. It is there unless a test says otherwise. */
  looks: new Map<string, "waits" | "there" | "gone">(),
  store: new Set<() => void>(),
  player: new Set<() => void>(),
  dispatch: vi.fn(),
  playOnceOpen: vi.fn(),
  skipOnceOpen: vi.fn(),
}))

vi.mock("react", () => ({
  useSyncExternalStore: (_: unknown, get: () => unknown) => get(),
}))
vi.mock("./miniBooks", () => ({
  readBook: () =>
    Promise.resolve(
      fakes.onPhone ? { readaloud: { downloadStatus: "DOWNLOADED" } } : null,
    ),
  keepReading: () => {},
  bookLook: (uuid: string) => fakes.looks.get(uuid) ?? "there",
  onPhone: (book: object) => book,
}))
vi.mock("@/lofi/playOnceOpen", () => ({
  playOnceOpen: fakes.playOnceOpen,
  skipOnceOpen: fakes.skipOnceOpen,
}))
vi.mock("@/logger", () => ({ logger: { error: vi.fn() } }))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: { widgetLinks: () => Promise.resolve(fakes.links) },
}))
vi.mock("@/modules/podcasts/playerInstance", () => ({
  useRestoreLastEpisode: () => {},
  player: {
    getView: () => fakes.view,
    subscribe: (listener: () => void) => fakes.player.add(listener),
  },
}))
vi.mock("@/store/store", () => ({
  store: {
    getState: () => fakes.bookshelf,
    subscribe: (listener: () => void) => fakes.store.add(listener),
    dispatch: fakes.dispatch,
  },
}))
vi.mock("@/store/selectors/bookshelfSelectors", () => ({
  getCurrentlyPlayingBookUuid: (state: Bookshelf) => state.uuid,
  getCurrentlyPlayingFormat: (state: Bookshelf) => state.format,
  getIsPlaying: (state: Bookshelf) => state.isPlaying,
}))
vi.mock("@/store/slices/bookshelfSlice", () => ({
  bookshelfSlice: {
    actions: {
      bookOpened: (payload: object) => ({ type: "opened", payload }),
      playbackSpeedContextChanged: () => ({ type: "context" }),
      miniPlayerWidgetSwiped: () => ({ type: "closed" }),
    },
  },
}))

type Module = typeof import("./playedLast")

async function start(links: string[] = []): Promise<Module> {
  fakes.links = links
  const module = await import("./playedLast")
  await vi.waitFor(() => undefined)
  return module
}

function book(state: Partial<Bookshelf>) {
  Object.assign(fakes.bookshelf, state)
  for (const listener of fakes.store) listener()
}

/** The store has read the book, or read it again. */
function readsNow(uuid: string, look: "waits" | "there" | "gone") {
  fakes.looks.set(uuid, look)
  for (const listener of fakes.store) listener()
}

function podcasts(view: Partial<typeof fakes.view>) {
  fakes.view = { ...fakes.view, ...view }
  for (const listener of fakes.player) listener()
}

const bookLink = `storyteller://continue?book=${BOOK}&format=readaloud`
const episodeLink = "storyteller://continue?episode=e1"

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  fakes.store.clear()
  fakes.player.clear()
  fakes.bookshelf = { uuid: null, format: null, isPlaying: false }
  fakes.view = { episode: { id: "e1" }, isPlaying: false }
  fakes.onPhone = true
  fakes.looks.clear()
})

describe("what was played last", () => {
  const isBook = (now: MiniNow) => now?.kind === "book" && now.uuid

  it("goes to whichever player starts to play", async () => {
    const { useMiniNow } = await start([episodeLink])
    expect(useMiniNow()).toEqual({ kind: "episode" })

    book({ uuid: BOOK, format: "audiobook", isPlaying: true })
    expect(useMiniNow()).toMatchObject({ uuid: BOOK, open: true })

    // The episode takes over. The book is only paused by that.
    book({ isPlaying: false })
    expect(isBook(useMiniNow())).toBe(BOOK)
    podcasts({ isPlaying: true })
    expect(useMiniNow()).toEqual({ kind: "episode" })
  })

  it("after a start it is the book that the widget names first", async () => {
    const { useMiniNow, playRemembered } = await start([bookLink, episodeLink])
    await vi.waitFor(() => {
      expect(useMiniNow()).toEqual({
        kind: "book",
        uuid: BOOK,
        format: "readaloud",
        open: false,
      })
    })
    playRemembered({ uuid: BOOK, format: "readaloud" }, false)
    const opened = { bookUuid: BOOK, format: "readaloud" }
    expect(fakes.playOnceOpen).toHaveBeenCalledWith(opened)
    expect(fakes.dispatch).toHaveBeenLastCalledWith({
      type: "opened",
      payload: opened,
    })
  })

  it("a second tap on play while the book opens does not open it again", async () => {
    const { playRemembered } = await start([bookLink])
    const lamp = { uuid: BOOK, format: "readaloud" as const }
    const opened = { bookUuid: BOOK, format: "readaloud" }
    playRemembered(lamp, false)
    playRemembered(lamp, true)
    expect(fakes.playOnceOpen.mock.calls).toEqual([[opened], [opened]])
    const openings = fakes.dispatch.mock.calls.filter(
      ([action]) => (action as { type: string }).type === "opened",
    )
    expect(openings).toHaveLength(1)
  })

  it("a skip opens the book that is only remembered, once, and does not play it", async () => {
    const { skipRemembered } = await start([bookLink])
    const lamp = { uuid: BOOK, format: "readaloud" as const }
    const opened = { bookUuid: BOOK, format: "readaloud" }
    skipRemembered(lamp, 30, false)
    skipRemembered(lamp, 30, true)
    expect(fakes.skipOnceOpen.mock.calls).toEqual([
      [opened, 30],
      [opened, 30],
    ])
    expect(fakes.playOnceOpen).not.toHaveBeenCalled()
    const openings = fakes.dispatch.mock.calls.filter(
      ([action]) => (action as { type: string }).type === "opened",
    )
    expect(openings).toEqual([[{ type: "opened", payload: opened }]])
  })

  it("a book that is not on the phone any more is left out", async () => {
    fakes.onPhone = false
    const { useMiniNow } = await start([bookLink, episodeLink])
    await vi.waitFor(() => {
      expect(useMiniNow()).toEqual({ kind: "episode" })
    })
  })

  it("a book that was opened and is not on the phone leaves what was there", async () => {
    const { useMiniNow } = await start([bookLink])
    await vi.waitFor(() => expect(isBook(useMiniNow())).toBe(BOOK))
    fakes.looks.set(OTHER, "gone")
    book({ uuid: OTHER, format: "readaloud" })
    expect(useMiniNow()).toMatchObject({ uuid: BOOK, open: false })

    // It was downloaded again, and plays.
    fakes.looks.set(OTHER, "there")
    book({ isPlaying: true })
    expect(useMiniNow()).toMatchObject({ uuid: OTHER, open: true })
  })

  it("a book is shown once it can be drawn, and what was there stays until then", async () => {
    const { useMiniNow } = await start([])
    fakes.view = { episode: null, isPlaying: false }
    fakes.looks.set(BOOK, "waits")
    book({ uuid: BOOK, format: "readaloud" })
    expect(isBook(useMiniNow())).not.toBe(BOOK)
    readsNow(BOOK, "there")
    expect(useMiniNow()).toMatchObject({ uuid: BOOK, open: true })

    fakes.looks.set(OTHER, "waits")
    book({ uuid: OTHER })
    expect(isBook(useMiniNow())).toBe(BOOK)
    readsNow(OTHER, "there")
    expect(isBook(useMiniNow())).toBe(OTHER)
  })

  it("a book that is removed while it is shown takes its capsule with it", async () => {
    const { useMiniNow, useHasMini } = await start([bookLink])
    podcasts({ episode: null })
    await vi.waitFor(() => expect(isBook(useMiniNow())).toBe(BOOK))
    readsNow(BOOK, "gone")
    expect(useMiniNow()).toBeNull()
    expect(useHasMini()).toBe(false)
  })

  it("keeps the book that was heard while an ebook is read", async () => {
    const { useMiniNow } = await start([episodeLink])
    book({ uuid: BOOK, format: "readaloud", isPlaying: true })
    book({ uuid: OTHER, format: "ebook", isPlaying: false })
    expect(useMiniNow()).toMatchObject({ uuid: BOOK, open: false })
  })

  it("Stop and Close leaves the episode", async () => {
    const { useMiniNow, stopAndClose } = await start([bookLink])
    book({ uuid: BOOK, format: "readaloud", isPlaying: true })
    fakes.dispatch.mockImplementation(() =>
      book({ uuid: null, format: null, isPlaying: false }),
    )
    stopAndClose()
    expect(useMiniNow()).toEqual({ kind: "episode" })
  })
})
