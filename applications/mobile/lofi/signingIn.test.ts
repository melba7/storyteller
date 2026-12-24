// LOFI-FORK: tests for signing in, again too, where the server lives now (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type RootState } from "@/store/appState"
import { type UUID } from "@/uuid"

import { openBooksDatabase } from "./testing/booksDatabase"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return { db: null as unknown, logins: new Map<string, string>() }
})
vi.mock("@/database/db", () => ({
  get db() {
    return phone.db
  },
  rawDb: { reactiveExecute: () => () => {} },
}))
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: () => Promise.resolve(null) },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-file-system", () => ({ Directory: class {}, File: class {} }))
vi.mock("expo-file-system/legacy", () => ({ documentDirectory: "file:///" }))
vi.mock("expo-image", () => ({ Image: {} }))
vi.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK: 0,
  getItemAsync: (key: string) => Promise.resolve(phone.logins.get(key) ?? null),
  setItemAsync: (key: string, login: string) => {
    phone.logins.set(key, login)
    return Promise.resolve()
  },
}))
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
vi.mock("@/modules/readium", () => ({ Storyteller: {} }))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))

const { migrations } = await import("@/migrations/migrations")
const { listenerMiddleware } =
  await import("@/store/listeners/listenerMiddleware")
const { localApi } = await import("@/store/localApi")
const { serverApi } = await import("@/store/serverApi")
const { newestAddress } = await import("./serverMove")
const { saveServerSession } = await import("@/auth/saveServerSession")
const { refusedServers } = await import("./refusedServers")

const OLD = "https://books.old.example"
const NEW = "https://books.new.example"
const HOME = "home" as UUID

let db: Kysely<DB>
const servers = () =>
  db.selectFrom("server").select(["uuid", "baseUrl", "username"]).execute()
const signIn = (serverUrl: string, serverUuid?: UUID, username = "reader") =>
  saveServerSession({
    serverUrl,
    username,
    sessionToken: { access_token: "new-login", token_type: "bearer" },
    ...(serverUuid ? { serverUuid } : {}),
  })

beforeEach(async () => {
  phone.logins.clear()
  db = await openBooksDatabase(migrations as never)
  phone.db = db
  await db.insertInto("server").values({ uuid: HOME, baseUrl: OLD }).execute()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("the address to sign in at", () => {
  it("is the one that the typed address points to", async () => {
    vi.stubGlobal("fetch", (asked: string) =>
      Promise.resolve({ url: asked.replace(OLD, NEW) }),
    )
    expect(await newestAddress(`${OLD}/`)).toBe(`${NEW}/`)
    expect(await newestAddress(`${NEW}/`)).toBe(`${NEW}/`)
  })

  it("is the typed one when nobody answers", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("No network")))
    expect(await newestAddress(`${OLD}/`)).toBe(`${OLD}/`)
  })

  it("is the typed one when the answer takes too long", async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      "fetch",
      (_: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_answer, fail) => {
          signal.addEventListener("abort", () => {
            fail(new Error("Aborted"))
          })
        }),
    )
    const address = newestAddress(`${OLD}/`)
    await vi.advanceTimersByTimeAsync(5000)
    vi.useRealTimers()
    expect(await address).toBe(`${OLD}/`)
  })
})

describe("a login that the server no longer takes", () => {
  const openStore = () =>
    configureStore({
      reducer: {
        [localApi.reducerPath]: localApi.reducer,
        [serverApi.reducerPath]: serverApi.reducer,
      },
      middleware: (getDefault) =>
        getDefault({ immutableCheck: false, serializableCheck: false })
          .prepend(listenerMiddleware.middleware)
          .concat(localApi.middleware, serverApi.middleware),
    })
  let store: ReturnType<typeof openStore>
  const refused = () =>
    refusedServers(store.getState() as RootState).map(({ uuid }) => uuid)
  /** The server takes one login only. */
  const serve = (login: string) => {
    vi.stubGlobal("fetch", (request: Request) => {
      const known = request.headers.get("Authorization") === `Bearer ${login}`
      return Promise.resolve(Response.json([], { status: known ? 200 : 401 }))
    })
  }

  beforeEach(async () => {
    store = openStore()
    phone.logins.set("server.home.token", "old-login")
    await store.dispatch(localApi.endpoints.listServers.initiate())
  })
  const askForBooks = () =>
    store.dispatch(
      serverApi.endpoints.listBooks.initiate(
        { serverUuid: HOME },
        { forceRefetch: true },
      ),
    )

  it("is told until the reader signs in again, which brings the books", async () => {
    serve("new-login")
    await askForBooks()
    expect(refused()).toEqual([HOME])

    await signIn(`${OLD}/`, HOME)
    store.dispatch(localApi.util.invalidateTags(["Servers"]))
    await vi.waitFor(() => {
      expect(refused()).toEqual([])
    })
  })

  it("gives the covers the new one", async () => {
    const login = localApi.endpoints.getServerAccessToken
    await store.dispatch(login.initiate({ serverUuid: HOME }))
    await signIn(`${OLD}/`, HOME)
    store.dispatch(localApi.util.invalidateTags(["Servers"]))
    await vi.waitFor(() => {
      const { data } = login.select({ serverUuid: HOME })(
        store.getState() as RootState,
      )
      expect(data).toBe("new-login")
    })
  })

  it("is still told when the phone has no network meanwhile", async () => {
    serve("new-login")
    await askForBooks()
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("No network")))
    await askForBooks()
    expect(refused()).toEqual([HOME])
  })

  it("isn't told of a server that takes it, or that nobody can reach", async () => {
    serve("old-login")
    await askForBooks()
    expect(refused()).toEqual([])

    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("No network")))
    store = openStore()
    await store.dispatch(localApi.endpoints.listServers.initiate())
    await askForBooks()
    expect(refused()).toEqual([])
  })
})

describe("signing in to a server that the phone has", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", (asked: string) =>
      Promise.resolve({ url: asked.replace(OLD, NEW) }),
    )
  })
  const belongsTo = (username: string) =>
    db.updateTable("server").set({ username }).execute()

  it("keeps the server with its books, at its new address", async () => {
    await signIn(`${NEW}/`, HOME)
    expect(await servers()).toEqual([
      { uuid: HOME, baseUrl: `${NEW}/`, username: "reader" },
    ])
    expect(phone.logins.get("server.home.token")).toBe("new-login")
  })

  it("finds it by its address, however its end was typed", async () => {
    await signIn(`${OLD}/`)
    expect(await servers()).toEqual([
      { uuid: HOME, baseUrl: `${OLD}/`, username: "reader" },
    ])
  })

  it("finds it by its old address, which points to the new one", async () => {
    await belongsTo("reader")
    await signIn(`${NEW}/`)
    expect(await servers()).toEqual([
      { uuid: HOME, baseUrl: `${NEW}/`, username: "reader" },
    ])
  })

  it("does not hand the books of one reader to another", async () => {
    await belongsTo("somebody else")
    phone.logins.set("server.home.token", "old-login")
    await expect(signIn(`${NEW}/`, HOME)).rejects.toThrow("somebody else")
    await expect(signIn(`${OLD}/`)).rejects.toThrow("somebody else")
    expect(await servers()).toEqual([
      { uuid: HOME, baseUrl: OLD, username: "somebody else" },
    ])
    expect(phone.logins.get("server.home.token")).toBe("old-login")
  })

  it("adds one when the address is new, or another reader's", async () => {
    await signIn("https://library.example/")
    expect(await servers()).toHaveLength(2)

    await belongsTo("somebody else")
    await signIn(`${NEW}/`)
    expect(await servers()).toHaveLength(3)
  })
})
