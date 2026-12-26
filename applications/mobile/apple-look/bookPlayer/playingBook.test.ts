// LOFI-FORK: the chapters of the book that plays are worked out once, not at every sentence that
// is read aloud (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { describe, expect, it, vi } from "vitest"

import { type UUID } from "@/uuid"

vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
})

vi.mock("@/database/db", () => ({
  db: null,
  rawDb: { reactiveExecute: () => () => {} },
}))
vi.mock("@/database/positions", () => ({
  updateBookPosition: () => Promise.resolve(),
}))
vi.mock("react-native", () => ({
  Alert: { alert() {} },
  Platform: { OS: "ios" },
}))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: () => Promise.resolve(null) },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-file-system", () => {
  class Nothing {
    exists = false
    parentDirectory = this
  }
  return { Directory: Nothing, File: Nothing }
})
vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///",
  deleteAsync: () => Promise.resolve(),
}))
vi.mock("expo-image", () => ({ Image: {} }))
vi.mock("expo-router", () => ({ router: {} }))
vi.mock("expo-secure-store", () => ({}))
vi.mock("@/legacy/persistence/books", () => ({
  readBookIds: () => Promise.resolve([]),
}))
vi.mock("@/legacy/persistence/files", () => ({}))
vi.mock("@/legacy/persistence/preferences", () => ({
  readGlobalPreferences: () => Promise.resolve(null),
}))
vi.mock("@/logger", () => ({
  logger: { debug() {}, error() {}, info() {}, trace() {} },
}))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/store/tracks", () => ({ generateTracks: () => Promise.resolve([]) }))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))
vi.mock("@/modules/readium", () => ({ Storyteller: {} }))

const { localApi } = await import("@/store/localApi")
const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")
const { getPlayingChapters } = await import("./playingBook")

const lamp = "lamp" as UUID

describe("the chapters of the book that plays", () => {
  it("are the same list after a sentence was read aloud", async () => {
    const store = configureStore({
      reducer: {
        [localApi.reducerPath]: localApi.reducer,
        bookshelf: bookshelfSlice.reducer,
      },
      middleware: (getDefault) =>
        getDefault({ immutableCheck: false, serializableCheck: false }).concat(
          localApi.middleware,
        ),
    })
    const tracks = [
      { bookUuid: lamp, relativeUri: "one.mp3", title: "One", duration: 600 },
      { bookUuid: lamp, relativeUri: "two.mp3", title: "Two", duration: 600 },
    ]
    await store.dispatch(
      localApi.util.upsertQueryData("getBook", { uuid: lamp }, {
        uuid: lamp,
        title: "The Lamp at Gull Point",
        position: { locator: { href: "one.xhtml" }, timestamp: 1 },
        readaloud: {
          audioManifest: {
            readingOrder: [{ href: "one.mp3" }, { href: "two.mp3" }],
            toc: [
              { href: "one.mp3", title: "The Letter" },
              { href: "two.mp3", title: "The Stairs" },
            ],
          },
        },
      } as never),
    )
    store.dispatch(
      bookshelfSlice.actions.playerAttached({
        bookUuid: lamp,
        format: "readaloud",
        tracks: tracks as never,
      }),
    )

    const before = getPlayingChapters(store.getState() as never)
    expect(before.map(({ title }) => title)).toEqual([
      "The Letter",
      "The Stairs",
    ])

    // What the store does at every sentence that is read aloud (`playerClipChanged`).
    await store
      .dispatch(
        localApi.endpoints.updatePosition.initiate(
          {
            bookUuid: lamp,
            locator: { href: "one.xhtml", locations: { fragments: ["s2"] } },
            timestamp: 2,
          } as never,
          { track: false },
        ),
      )
      .unwrap()

    const after = getPlayingChapters(store.getState() as never)
    expect(after).toBe(before)
  })
})
