// LOFI-FORK: tests for what the Home Screen widget is told about books (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { beforeEach, describe, expect, it, vi } from "vitest"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return { told: [] as Record<string, unknown>[] }
})
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: {
    keepForWidget: (item: Record<string, unknown>) => {
      phone.told.push(item)
      return Promise.resolve()
    },
  },
}))
// The selectors come with the whole database behind them; these are the ones that are used here.
vi.mock("@/store/selectors/bookshelfSelectors", () => ({
  getIsPlaying: (state: State) => state.bookshelf.isPlaying,
  getCurrentlyPlayingBookUuid: (state: State) => state.bookshelf.book,
  getCurrentlyPlayingFormat: (state: State) => state.bookshelf.format,
  getTracks: (state: State) => state.bookshelf.tracks,
}))

import { listenerMiddleware } from "@/store/listeners/listenerMiddleware"

import "./continueBook"

type Bookshelf = {
  isPlaying: boolean
  book: string | null
  format: "readaloud" | "ebook" | "audiobook" | null
  tracks: object[]
}
type State = { bookshelf: Bookshelf }

const track = {
  bookTitle: "The Salt Road",
  author: "Theo Grant",
  coverUri: "file:///covers/salt.jpg",
}
const nothing: Bookshelf = {
  isPlaying: false,
  book: null,
  format: null,
  tracks: [],
}

function makeStore() {
  return configureStore({
    reducer: {
      bookshelf: (
        state = nothing,
        action: { type: string; with?: Partial<Bookshelf> },
      ) => (action.type === "test/set" ? { ...state, ...action.with } : state),
    },
    middleware: (getDefault) =>
      getDefault().prepend(listenerMiddleware.middleware),
  })
}

describe("the book in the widget", () => {
  let store: ReturnType<typeof makeStore>
  const set = (change: Partial<Bookshelf>) =>
    store.dispatch({ type: "test/set", with: change })

  beforeEach(() => {
    phone.told = []
    store = makeStore()
    set({ book: "a-1", format: "readaloud", tracks: [track] })
  })

  it("is told when it starts to play, with the link that plays it on", () => {
    expect(phone.told).toEqual([])
    set({ isPlaying: true })
    expect(phone.told).toEqual([
      {
        kind: "book",
        title: "The Salt Road",
        by: "Theo Grant",
        link: "storyteller://continue?book=a-1&format=readaloud",
        cover: "file:///covers/salt.jpg",
        playing: true,
      },
    ])
  })

  it("is told again after a pause, and not at other changes", () => {
    set({ isPlaying: true })
    set({ tracks: [track, track] })
    set({ isPlaying: false })
    expect(phone.told).toHaveLength(1)
    set({ isPlaying: true })
    expect(phone.told).toHaveLength(2)
  })

  it("is nothing without a track to name it from", () => {
    set({ tracks: [], isPlaying: true })
    expect(phone.told).toEqual([])
  })
})
