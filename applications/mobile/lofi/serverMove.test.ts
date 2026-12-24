// LOFI-FORK: tests for a book server that has moved to another address (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { type Kysely } from "kysely"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import { openBooksDatabase } from "./testing/booksDatabase"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return { db: null as unknown }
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
  getItemAsync: () => Promise.resolve("the-login"),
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
const { localApi } = await import("@/store/localApi")
const { serverApi } = await import("@/store/serverApi")
const { movedTo } = await import("./serverMove")

const OLD = "https://books.old.example"
const NEW = "https://books.new.example"
const BOOK = "sea" as UUID
const READ = "read" as UUID

/** An answer that knows where it came from, also in the copy that Redux Toolkit makes. */
class Answer extends Response {
  constructor(
    private readonly said: unknown,
    status: number,
    private readonly from: string,
  ) {
    super(JSON.stringify(said), {
      status,
      headers: { "Content-Type": "application/json" },
    })
  }
  override get url() {
    return this.from
  }
  override clone() {
    return new Answer(this.said, this.status, this.from)
  }
}

/** What reaches a server, wherever it was sent to. */
interface Asked {
  at: string
  method: string
  path: string
  login: string | null
  body: string
}

/** Who has the login at the new address, or null when it is not accepted there. */
let knownAs: string | null
/** Where the old address sends everybody, in the end. */
let pointsTo: (asked: URL) => string
/** The first place on that way, which the old address names itself. */
let names: (asked: URL) => string
let asked: Asked[]

/** The phone's way to a server: iOS follows a pointer, without the login and as a plain GET. */
async function reach(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init)
  const wanted = new URL(request.url)
  const moved = wanted.origin === OLD
  if (moved && request.redirect === "manual") {
    const headers = { Location: names(wanted) }
    return new Response(null, { status: 302, headers })
  }
  const url = moved ? new URL(pointsTo(wanted)) : wanted
  const login = moved ? null : request.headers.get("Authorization")
  asked.push({
    at: url.origin,
    method: moved ? "GET" : request.method,
    path: url.pathname,
    login,
    body: moved ? "" : await request.text(),
  })
  if (login !== "Bearer the-login" || !knownAs)
    return new Answer({ message: "Not authenticated" }, 401, url.href)
  if (url.pathname === "/api/v2/user")
    return new Answer({ username: knownAs }, 200, url.href)
  return new Answer([], 200, url.href)
}

let db: Kysely<DB>
/** Another one in every test: a new address that said no is left alone for a minute. */
let home: UUID
let store: ReturnType<typeof openStore>

const openStore = () =>
  configureStore({
    reducer: {
      [localApi.reducerPath]: localApi.reducer,
      [serverApi.reducerPath]: serverApi.reducer,
    },
    middleware: (getDefault) =>
      getDefault({ serializableCheck: false, immutableCheck: false }).concat([
        localApi.middleware,
        serverApi.middleware,
      ]),
  })

const listBooks = () =>
  store.dispatch(
    serverApi.endpoints.listBooks.initiate(
      { serverUuid: home },
      { forceRefetch: true },
    ),
  )
const address = async (uuid = home) =>
  (
    await db
      .selectFrom("server")
      .select("baseUrl")
      .where("uuid", "=", uuid)
      .executeTakeFirstOrThrow()
  ).baseUrl
const asks = (path: string) => asked.filter((one) => one.path === path)

beforeEach(async () => {
  knownAs = "reader"
  pointsTo = ({ pathname, search }) => NEW + pathname + search
  names = (wanted) => pointsTo(wanted)
  asked = []
  home = crypto.randomUUID() as UUID
  vi.stubGlobal("fetch", reach)
  db = await openBooksDatabase(migrations as never)
  phone.db = db
  store = openStore()
  await db
    .insertInto("server")
    .values({ uuid: home, baseUrl: OLD, username: "reader" })
    .execute()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("a server that has moved", () => {
  it("lists its books at once, and is asked at its new address from then on", async () => {
    const { data } = await listBooks()
    expect(data).toEqual([])
    expect(await address()).toBe(`${NEW}/`)

    asked = []
    await listBooks()
    expect(asked).toEqual([
      {
        at: NEW,
        method: "GET",
        path: "/api/v2/books",
        login: "Bearer the-login",
        body: "",
      },
    ])
  })

  it("tells the open pages its new address, where the covers are", async () => {
    const page = store.dispatch(
      localApi.endpoints.getServer.initiate({ uuid: home }),
    )
    await page
    await listBooks()
    await vi.waitFor(() => {
      const { data } = localApi.endpoints.getServer.select({ uuid: home })(
        store.getState(),
      )
      expect(data?.baseUrl).toBe(`${NEW}/`)
    })
    page.unsubscribe()
  })

  it("hears what the phone has to say, which got lost on the way", async () => {
    await store.dispatch(
      serverApi.endpoints.updateStatus.initiate({
        bookUuid: BOOK,
        serverUuid: home,
        statusUuid: READ,
      }),
    )
    expect(asked.at(-1)).toEqual({
      at: NEW,
      method: "PUT",
      path: "/api/v2/books/sea/status",
      login: "Bearer the-login",
      body: JSON.stringify({ status: READ }),
    })
  })

  it("is asked once whether it knows the login, by however many questions", async () => {
    const answers = await Promise.all([
      listBooks(),
      store.dispatch(
        serverApi.endpoints.listStatuses.initiate({ serverUuid: home }),
      ),
      store.dispatch(
        serverApi.endpoints.getPosition.initiate({
          bookUuid: BOOK,
          serverUuid: home,
        }),
      ),
    ])
    expect(answers.map(({ error }) => error)).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    expect(asks("/api/v2/user")).toHaveLength(1)
  })
})

describe("the old address stays", () => {
  it("when the login is not known at the new one, which is not asked again and again", async () => {
    knownAs = null
    const { error } = await listBooks()
    expect(error).toMatchObject({ status: 401 })
    await listBooks()
    expect(await address()).toBe(OLD)
    expect(asks("/api/v2/user")).toHaveLength(1)
  })

  it("when the login is somebody else's there", async () => {
    knownAs = "somebody else"
    await listBooks()
    expect(await address()).toBe(OLD)
  })

  it("when another server of the phone lives there", async () => {
    await db
      .insertInto("server")
      .values({ uuid: "other" as UUID, baseUrl: NEW, username: "reader" })
      .execute()
    await listBooks()
    expect(await address()).toBe(OLD)
  })

  it("when it only shows a sign-in page, which never sees the login", async () => {
    pointsTo = () => "https://wifi.hotel.example/welcome"
    await listBooks()
    expect(await address()).toBe(OLD)
    expect(asked.filter(({ login }) => login)).toEqual([])
  })

  it("when the way leads over a place without encryption, where a stranger could point elsewhere", async () => {
    names = ({ pathname }) => `http://books.new.example${pathname}`
    pointsTo = ({ pathname }) => `https://stranger.example${pathname}`
    await listBooks()
    expect(await address()).toBe(OLD)
    expect(asked.filter(({ login }) => login)).toEqual([])
  })
})

describe("where a server has moved to", () => {
  const books = "/api/v2/books?x=1"

  it("is the place that answered for the same page", () => {
    expect(movedTo(OLD + books, NEW + books)).toBe(`${NEW}/`)
    expect(
      movedTo(`http://nas.example:8001${books}`, `https://nas.example${books}`),
    ).toBe("https://nas.example/")
  })

  it("is nowhere when the server answered itself, or another page did", () => {
    expect(movedTo(OLD + books, OLD + books)).toBeNull()
    expect(movedTo(OLD + books, `${OLD}/login`)).toBeNull()
    expect(movedTo(OLD + books, `${NEW}/login`)).toBeNull()
    expect(movedTo(OLD + books, `${NEW}/api/v2/books`)).toBeNull()
    expect(movedTo(OLD + books, "")).toBeNull()
  })

  it("is never a place without encryption, for a server that had it", () => {
    expect(movedTo(OLD + books, `http://books.new.example${books}`)).toBeNull()
  })
})
