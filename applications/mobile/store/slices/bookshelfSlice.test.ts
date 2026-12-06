// LOFI-FORK: the fork's tests of opening a book twice and of an open that fails (see FORK.md).
import {
  type ListenerEffectAPI,
  type ThunkDispatch,
  type UnknownAction,
  configureStore,
  createListenerMiddleware,
} from "@reduxjs/toolkit"
import assert from "node:assert/strict"
import { test, vi } from "vitest"

import { endLoadingOnFailure } from "@/lofi/bookOpenFailure"
import { type UUID } from "@/uuid"

import { type BookshelfState, bookshelfSlice } from "./bookshelfSlice"

// The real API pulls in React Native, which cannot load outside the app. The
// slice only needs the matcher for a deleted book, which these tests never hit.
vi.mock("@/logger", () => ({
  logger: { debug: () => {}, error: () => {}, warn: () => {} },
}))
vi.mock("@/store/localApi", () => ({
  localApi: {
    endpoints: { deleteBook: { matchFulfilled: () => false } },
  },
}))

const { bookOpened, playerQueued } = bookshelfSlice.actions
const book = "book-1" as UUID
const initial = bookshelfSlice.getInitialState()

test("opening a book starts loading its audio", () => {
  const state = bookshelfSlice.reducer(
    initial,
    bookOpened({ bookUuid: book, format: "audiobook" }),
  )
  assert.equal(state.isAudioLoading, true)
})

test("reopening the same book while it loads keeps it loading", () => {
  const opened = bookshelfSlice.reducer(
    initial,
    bookOpened({ bookUuid: book, format: "audiobook" }),
  )
  const reopened = bookshelfSlice.reducer(
    opened,
    bookOpened({ bookUuid: book, format: "audiobook" }),
  )
  assert.equal(reopened.isAudioLoading, true)
})

test("reopening a loaded book does not start loading again", () => {
  const loaded = {
    ...initial,
    currentlyPlayingBookUuid: book,
    currentlyPlayingFormat: "audiobook" as const,
    isAudioLoading: false,
  }
  const reopened = bookshelfSlice.reducer(
    loaded,
    bookOpened({ bookUuid: book, format: "audiobook" }),
  )
  assert.equal(reopened.isAudioLoading, false)
})

type TestState = { bookshelf: BookshelfState }
type Open = (
  action: ReturnType<typeof bookOpened>,
  api: ListenerEffectAPI<
    TestState,
    ThunkDispatch<TestState, unknown, UnknownAction>
  >,
) => Promise<void>

/** A store whose book opens run `open`, as bookOpenListener's do. */
function storeOpening(
  open: Open,
  onError: (error: unknown) => void = () => {},
) {
  const listener = createListenerMiddleware<TestState>({ onError })
  const store = configureStore({
    reducer: { bookshelf: bookshelfSlice.reducer },
    middleware: (defaults) => defaults().prepend(listener.middleware),
  })
  listener.startListening({
    actionCreator: bookOpened,
    effect: endLoadingOnFailure(open),
  })
  return store
}

test("an open that fails ends the loading, and the error is still reported", async () => {
  const failure = new Error("The book's files are missing.")
  const onError = vi.fn()
  const store = storeOpening(() => Promise.reject(failure), onError)
  store.dispatch(bookOpened({ bookUuid: book, format: "readaloud" }))
  await vi.waitFor(() => assert.equal(onError.mock.calls.length, 1))
  assert.equal(store.getState().bookshelf.isAudioLoading, false)
  assert.equal(onError.mock.calls[0]?.[0], failure)
})

test("an open cancelled by a second one leaves the loading to the second", async () => {
  const resume: (() => void)[] = []
  const store = storeOpening(async (_action, api) => {
    api.cancelActiveListeners()
    await new Promise<void>((resolve) => resume.push(resolve))
    api.throwIfCancelled()
    api.dispatch(playerQueued({ tracks: [] }))
  })
  store.dispatch(bookOpened({ bookUuid: book, format: "readaloud" }))
  store.dispatch(bookOpened({ bookUuid: book, format: "readaloud" }))
  resume[0]?.()
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(store.getState().bookshelf.isAudioLoading, true)
  resume[1]?.()
  await vi.waitFor(() =>
    assert.equal(store.getState().bookshelf.isAudioLoading, false),
  )
})
