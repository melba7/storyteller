// LOFI-FORK: tests for the place of a book that plays while another one is opened, while the small
// player is swiped away, and while it just plays on (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import { openBooksDatabase } from "./testing/booksDatabase"

type Track = { bookUuid: string; relativeUri: string; duration: number }

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    db: null as unknown,
    /** The native player: what is loaded, where it stands and the sentence that is read. */
    tracks: [] as Track[],
    time: 0,
    clip: null as { locator: { href: string } } | null,
    /** How long the player looks for the sentence, and how long it takes to go to a place. */
    clipMs: 1,
    seekMs: 1,
    /** Tells the store that the sound stopped, so long after `pause`, which answers after 2 ms. */
    stopped: () => {},
    tellsAfter: 4,
  }
})
const soon = (ms = 1) => new Promise<void>((done) => setTimeout(done, ms))

vi.mock("@/database/db", () => ({
  get db() {
    return phone.db
  },
  rawDb: { reactiveExecute: () => () => {} },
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
vi.mock("@/store/tracks", () => ({
  generateTracks: ({ uuid }: { uuid: string }) =>
    Promise.resolve([audio(uuid)]),
}))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))
vi.mock("@/modules/readium/src/ReadiumModule", () => ({ default: {} }))
vi.mock("@/modules/readium", async () => {
  const { buildAudiobookLocator, getAudiobookLocatorPosition } =
    await import("@/modules/readium/audiobook")
  const answer = async <T>(value: T, ms = 1) => {
    await soon(ms)
    return value
  }
  return {
    buildAudiobookLocator,
    getClip: (_book: object, _format: string, locator: { href: string }) =>
      Promise.resolve({
        relativeUrl: locator.href,
        start: getAudiobookLocatorPosition(locator as never),
      }),
    getFragment: () => Promise.resolve(null),
    Storyteller: {
      pause: async () => {
        if (phone.tellsAfter === 0) phone.stopped()
        else setTimeout(phone.stopped, phone.tellsAfter)
        await soon(2)
      },
      unload: async () => {
        phone.tracks = []
        phone.time = 0
        await soon()
      },
      getCurrentTrack: () => answer(phone.tracks[0] ?? null),
      getCurrentClip: () => answer(phone.clip, phone.clipMs),
      getPosition: () => answer(phone.time),
      getTracks: () => answer(phone.tracks),
      loadTracks: async (tracks: Track[]) => {
        phone.tracks = tracks
        await soon()
      },
      seekTo: async (href: string, time: number) => {
        await soon(phone.seekMs)
        if (phone.tracks[0]?.relativeUri === href) phone.time = time
      },
      setRate: () => soon(),
    },
  }
})

const { migrations } = await import("@/migrations/migrations")
const { getBookPosition } = await import("@/database/positions")
const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { localApi } = await import("@/store/localApi")
await import("@/store/listeners/bookOpenListener")
await import("@/store/listeners/playerListeners")
await import("@/store/listeners/syncListeners")
const { playerClipChanged } = await import("@/store/actions")
const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")
const { bookOpened, isPlayingChanged, miniPlayerWidgetSwiped, playerAttached } =
  bookshelfSlice.actions

function audio(bookUuid: string): Track {
  return { bookUuid, relativeUri: `${bookUuid}.mp3`, duration: 20000 }
}

const sea = "sea" as UUID
const salt = "salt" as UUID
/** When the two books were paused last. */
const PAUSED = { sea: 1000, salt: 2000 }

describe("the place of a book that plays", () => {
  let db: Kysely<DB>
  let store: ReturnType<typeof makeStore>
  const makeStore = () =>
    configureStore({
      reducer: {
        [localApi.reducerPath]: localApi.reducer,
        bookshelf: bookshelfSlice.reducer,
      },
      middleware: (getDefault) =>
        getDefault({ immutableCheck: false, serializableCheck: false })
          .prepend(listenerMiddleware.middleware)
          .concat(localApi.middleware),
    })
  /** The file, the second in it, and when it was saved. */
  const place = async (uuid: UUID) => {
    const saved = await getBookPosition(uuid)
    return [
      saved?.locator.href,
      saved?.locator.locations?.fragments?.[0],
      saved?.timestamp,
    ]
  }

  beforeEach(async () => {
    db = await openBooksDatabase(migrations as never)
    Object.assign(phone, {
      db,
      clip: null,
      clipMs: 1,
      seekMs: 1,
      tellsAfter: 4,
    })
    for (const [uuid, time] of [
      [sea, 100],
      [salt, 500],
    ] as const) {
      await db
        .insertInto("book")
        .values({ uuid, title: uuid } as never)
        .execute()
      await db
        .insertInto("position")
        .values({
          uuid: `place-${uuid}`,
          bookUuid: uuid,
          locator: JSON.stringify({
            href: `${uuid}.mp3`,
            locations: { fragments: [`t=${time}`] },
          }),
          timestamp: PAUSED[uuid as keyof typeof PAUSED],
        } as never)
        .execute()
    }
    store = makeStore()
    phone.stopped = () => {
      store.dispatch(isPlayingChanged({ isPlaying: false }))
    }
    // The sea's audiobook was paused at 1:40 and has played on to 1:01:40.
    phone.tracks = [audio(sea)]
    phone.time = 3700
    store.dispatch(
      playerAttached({
        bookUuid: sea,
        format: "audiobook",
        tracks: phone.tracks as never,
      }),
    )
    store.dispatch(isPlayingChanged({ isPlaying: true }))
  })

  afterEach(async () => {
    vi.useRealTimers()
    await db.destroy()
  })

  it.each([0, 4])(
    "stays with its book when another one is opened (the pause is told after %i ms)",
    async (tellsAfter) => {
      phone.tellsAfter = tellsAfter
      store.dispatch(bookOpened({ bookUuid: salt, format: "audiobook" }))
      await vi.waitFor(() => {
        expect([phone.tracks[0]?.bookUuid, phone.time]).toEqual([salt, 500])
      })
      expect(await place(sea)).toEqual([
        "sea.mp3",
        "t=3700",
        expect.any(Number),
      ])
      expect((await place(sea))[2]).toBeGreaterThan(PAUSED.sea)
      expect(await place(salt)).toEqual(["salt.mp3", "t=500", PAUSED.salt])
    },
  )

  it("leaves the other book at its own place when the pause is told late", async () => {
    phone.tellsAfter = 25
    phone.seekMs = 60
    store.dispatch(bookOpened({ bookUuid: salt, format: "audiobook" }))
    await vi.waitFor(() => {
      expect([phone.tracks[0]?.bookUuid, phone.time]).toEqual([salt, 500])
    })
    await soon(10)
    expect(await place(salt)).toEqual(["salt.mp3", "t=500", PAUSED.salt])
  })

  it.each([
    ["opened twice", bookOpened({ bookUuid: salt, format: "audiobook" })],
    ["opened after a swipe", miniPlayerWidgetSwiped()],
  ])("does not empty the player of a book that is %s", async (_, first) => {
    // Looking for the sentence of the book before takes longer than opening the next one.
    phone.clipMs = 40
    store.dispatch(first)
    await soon(3)
    store.dispatch(bookOpened({ bookUuid: salt, format: "audiobook" }))
    await soon(150)
    expect([phone.tracks[0]?.bookUuid, phone.time]).toEqual([salt, 500])
  })

  it.each([
    [0, 1],
    [1, 1],
    [4, 1],
    [4, 3],
  ])(
    "is kept when its files are removed (the pause is told after %i ms, the sentence found in %i)",
    async (tellsAfter, clipMs) => {
      Object.assign(phone, { tellsAfter, clipMs })
      const { deleteBook } = localApi.endpoints
      void store.dispatch(
        deleteBook.initiate({ bookUuid: sea, format: "audiobook" }),
      )
      await soon(30)
      expect(phone.tracks).toEqual([])
      const saved = await getBookPosition(sea)
      expect(saved?.locator).toMatchObject({
        href: "sea.mp3",
        locations: { fragments: ["t=3700"], totalProgression: 0.185 },
      })
    },
  )

  it("plays on when only its ebook is removed", async () => {
    const { deleteBook } = localApi.endpoints
    await store.dispatch(
      deleteBook.initiate({ bookUuid: sea, format: "ebook" }),
    )
    await soon(10)
    expect(phone.tracks[0]?.bookUuid).toBe(sea)
    expect(store.getState().bookshelf).toMatchObject({
      currentlyPlayingBookUuid: sea,
      isPlaying: true,
    })
  })

  it("keeps the time of its pause when it had been paused", async () => {
    store.dispatch(isPlayingChanged({ isPlaying: false }))
    await vi.waitFor(async () => {
      expect((await place(sea))[1]).toBe("t=3700")
    })
    const paused = await place(sea)
    await soon(5)
    store.dispatch(bookOpened({ bookUuid: salt, format: "audiobook" }))
    await vi.waitFor(() => {
      expect(phone.time).toBe(500)
    })
    expect(await place(sea)).toEqual(paused)
  })

  it("is not written over by a sentence of the book before", async () => {
    store.dispatch(bookOpened({ bookUuid: salt, format: "audiobook" }))
    const clip = { locator: { href: "sea.xhtml", type: "text" } }
    store.dispatch(playerClipChanged({ clip: clip as never }))
    await vi.waitFor(() => {
      expect(phone.tracks[0]?.bookUuid).toBe(salt)
    })
    await soon(10)
    expect(await place(salt)).toEqual(["salt.mp3", "t=500", PAUSED.salt])
  })

  it("is saved when the small player is swiped away", async () => {
    store.dispatch(miniPlayerWidgetSwiped())
    await vi.waitFor(async () => {
      expect((await place(sea)).slice(0, 2)).toEqual(["sea.mp3", "t=3700"])
    })
    expect(phone.tracks).toEqual([])
  })

  describe("while it plays on", () => {
    const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * 60e3)
    const start = async (format: "audiobook" | "readaloud") => {
      const tracks = phone.tracks as never
      store.dispatch(isPlayingChanged({ isPlaying: false }))
      await vi.waitFor(async () => {
        expect((await place(sea))[1]).toBe("t=3700")
      })
      vi.useFakeTimers()
      store.dispatch(playerAttached({ bookUuid: sea, format, tracks }))
      store.dispatch(isPlayingChanged({ isPlaying: true }))
    }

    it("is saved every minute, because a closed app tells nobody", async () => {
      await start("audiobook")
      phone.time = 4000
      await minutes(0.9)
      expect((await place(sea))[1]).toBe("t=3700")
      await minutes(0.2)
      expect((await place(sea))[1]).toBe("t=4000")
      phone.time = 4060
      await minutes(1)
      expect((await place(sea))[1]).toBe("t=4060")
    })

    it("is the sentence that is read, in a book with sentences", async () => {
      await start("readaloud")
      phone.clip = { locator: { href: "sea-12.xhtml" } }
      await minutes(1.1)
      expect((await place(sea))[0]).toBe("sea-12.xhtml")
    })

    it("is left alone after a pause", async () => {
      await start("audiobook")
      store.dispatch(isPlayingChanged({ isPlaying: false }))
      await minutes(0.1)
      const paused = await place(sea)
      phone.time = 9000
      await minutes(3)
      expect(await place(sea)).toEqual(paused)
    })
  })
})
