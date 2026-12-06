import assert from "node:assert/strict"
import { test, vi } from "vitest"

import { type UUID } from "@/uuid"

import { bookshelfSlice } from "./bookshelfSlice"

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

const { bookOpened } = bookshelfSlice.actions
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
