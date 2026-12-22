// The Books side's own data: what a sync, a removed server and an import do to the library.
import { type Kysely } from "kysely"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type BookWithRelations as ServerBook } from "@storyteller-platform/web/src/database/books"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

import { openBooksDatabase } from "./testing/booksDatabase"

const holder = vi.hoisted(() => {
  ;(globalThis as unknown as Record<string, unknown>)["__DEV__"] = false
  return { db: null as unknown }
})
vi.mock("@/database/db", () => ({
  get db() {
    return holder.db
  },
}))
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: () => Promise.resolve(null) },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-file-system", () => ({}))
vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///docs/",
}))
vi.mock("expo-image", () => ({
  Image: {
    clearDiskCache: () => Promise.resolve(true),
    getCachePathAsync: () => Promise.resolve(null),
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
vi.mock("@/modules/readium", () => ({}))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/store/persistence/files", () => ({}))
vi.mock("@/store/serverApi", () => ({ getCoverUrl: () => "https://cover" }))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))

const { migrations } = await import("@/migrations/migrations")
const books = await import("@/database/books")
const { trimDeletedServerBooks, upsertServerBooks } =
  await import("@/database/serverBooks")
const { deleteServer } = await import("@/database/servers")

const HOME = "home" as UUID
const OTHER = "other" as UUID
let db: Kysely<DB>

beforeEach(async () => {
  db = await openBooksDatabase(migrations as never)
  holder.db = db
  for (const uuid of [HOME, OTHER]) {
    await db
      .insertInto("server")
      .values({ uuid, baseUrl: `https://${uuid}` })
      .execute()
  }
})

const titles = async () => (await books.getBooks()).map(({ title }) => title)

type Named = { uuid: string; name: string }

function serverBook(
  title: string,
  {
    audiobook = false,
    ...over
  }: {
    audiobook?: boolean
    authors?: Named[]
    tags?: Named[]
    series?: Named[]
  } = {},
) {
  return {
    uuid: title,
    id: null,
    title,
    status: null,
    position: null,
    ebook: { uuid: `${title}-ebook`, cover: null },
    audiobook: audiobook ? { uuid: `${title}-audio`, cover: null } : null,
    readaloud: null,
    authors: [],
    narrators: [],
    creators: [],
    series: [],
    collections: [],
    tags: [],
    ...over,
  } as unknown as ServerBook
}

const imported = (title: string, authors: string[] = []) =>
  books.createBook(
    { uuid: title as UUID, title, ebookCoverUrl: `books/covers/${title}.jpg` },
    {
      creators: authors.map((name) => ({
        uuid: crypto.randomUUID() as UUID,
        name,
        fileAs: name,
        role: "aut" as const,
      })),
      tags: [{ uuid: crypto.randomUUID() as UUID, name: "Sea stories" }],
      series: [
        {
          uuid: crypto.randomUUID() as UUID,
          name: "Lamps",
          featured: "true",
        },
      ],
      ebook: { uuid: crypto.randomUUID() as UUID },
    },
  )

const downloaded = (title: string) =>
  db
    .updateTable("ebook")
    .set({ downloadStatus: "DOWNLOADED" })
    .where("bookUuid", "=", title as UUID)
    .execute()

const marked = (table: "bookmark" | "highlight", title: string) =>
  db
    .insertInto(table)
    .values({
      uuid: crypto.randomUUID(),
      bookUuid: title,
      locator: "{}",
      ...(table === "highlight" && { color: "yellow" }),
    } as never)
    .execute()

describe("removing a server", () => {
  it("leaves imported books and other servers' books alone", async () => {
    await upsertServerBooks([serverBook("Here"), serverBook("Gone")], HOME)
    await upsertServerBooks([serverBook("Elsewhere")], OTHER)
    await imported("Imported")
    await downloaded("Here")

    expect(await books.deleteBooksFromServer(HOME)).toEqual(["Here"])
    expect((await titles()).sort()).toEqual(["Elsewhere", "Here", "Imported"])
  })

  it("leaves them alone when none of the server's books is on the phone", async () => {
    await upsertServerBooks([serverBook("Gone")], HOME)
    await imported("Imported")

    expect(await books.deleteBooksFromServer(HOME)).toEqual([])
    expect(await titles()).toEqual(["Imported"])
  })

  it("leaves the books that have a bookmark or a highlight", async () => {
    await upsertServerBooks(
      [serverBook("Marked"), serverBook("Coloured"), serverBook("Gone")],
      HOME,
    )
    await marked("bookmark", "Marked")
    await marked("highlight", "Coloured")

    expect((await books.deleteBooksFromServer(HOME)).sort()).toEqual([
      "Coloured",
      "Marked",
    ])
    expect((await titles()).sort()).toEqual(["Coloured", "Marked"])
  })

  it("downloads nothing more for the books that stay", async () => {
    await upsertServerBooks(
      [serverBook("Here", { audiobook: true }), serverBook("Marked")],
      HOME,
    )
    await downloaded("Here")
    await marked("bookmark", "Marked")
    await db
      .updateTable("audiobook")
      .set({ downloadStatus: "QUEUED" })
      .where("bookUuid", "=", "Here" as UUID)
      .execute()
    await db
      .updateTable("ebook")
      .set({ downloadStatus: "DOWNLOADING", downloadProgress: 40 })
      .where("bookUuid", "=", "Marked" as UUID)
      .execute()
    await books.deleteBooksFromServer(HOME)

    const here = await books.getBook("Here" as UUID)
    expect(here?.ebook?.downloadStatus).toBe("DOWNLOADED")
    expect(here?.audiobook?.downloadStatus).toBe("NONE")
    expect((await books.getBook("Marked" as UUID))?.ebook).toMatchObject({
      downloadStatus: "NONE",
      downloadProgress: 0,
    })
  })

  it("leaves a book that is on the phone its author, series and tags", async () => {
    await upsertServerBooks(
      [
        serverBook("Here", {
          authors: [{ uuid: "ann", name: "Ann" }],
          tags: [{ uuid: "t1", name: "Sea" }],
          series: [{ uuid: "s1", name: "Lamps" }],
        }),
      ],
      HOME,
    )
    await downloaded("Here")
    await deleteServer(HOME)

    const book = await books.getBook("Here" as UUID)
    expect(book?.serverUuid).toBeNull()
    expect(book?.authors.map(({ name }) => name)).toEqual(["Ann"])
    expect(book?.series.map(({ name }) => name)).toEqual(["Lamps"])
    expect(book?.tags.map(({ name }) => name)).toEqual(["Sea"])
  })
})

describe("a sync", () => {
  const ann = { uuid: "ann", name: "Ann" }
  const bob = { uuid: "bob", name: "Bob" }

  it("forgets an author, a series and a tag that the server took off a book", async () => {
    await upsertServerBooks(
      [
        serverBook("Book", {
          authors: [ann],
          tags: [{ uuid: "t1", name: "Sea" }],
          series: [{ uuid: "s1", name: "Lamps" }],
        }),
      ],
      HOME,
    )
    await upsertServerBooks([serverBook("Book", { authors: [bob] })], HOME)

    const book = await books.getBook("Book" as UUID)
    expect(book?.authors.map(({ name }) => name)).toEqual(["Bob"])
    expect(book?.tags).toEqual([])
    expect(book?.series).toEqual([])
  })

  it("keeps an author whom the server now lists under another id", async () => {
    const first = serverBook("First", { authors: [ann] })
    const second = serverBook("Second", {
      authors: [{ uuid: "ann-again", name: "Ann" }],
    })
    await upsertServerBooks([first, second], HOME)
    await books.deleteBook("First" as UUID)
    await trimDeletedServerBooks([second], HOME)

    const book = await books.getBook("Second" as UUID)
    expect(book?.authors.map(({ name }) => name)).toEqual(["Ann"])
  })
})

describe("a tag of the server", () => {
  const sea = { uuid: "t1", name: "Sea" }
  const tagsOf = async (title: string) =>
    (await books.getBook(title as UUID))?.tags.map(({ name }) => name)

  it("is taken again after a log out, which left it to a kept book", async () => {
    const here = serverBook("Here", { tags: [sea] })
    await upsertServerBooks([here], HOME)
    await downloaded("Here")
    await deleteServer(HOME)

    await upsertServerBooks([here, serverBook("New", { tags: [sea] })], OTHER)
    expect(await tagsOf("Here")).toEqual(["Sea"])
    expect(await tagsOf("New")).toEqual(["Sea"])
  })

  it("can be renamed there", async () => {
    await upsertServerBooks([serverBook("Here", { tags: [sea] })], HOME)
    await upsertServerBooks(
      [serverBook("Here", { tags: [{ ...sea, name: "Ocean" }] })],
      HOME,
    )
    expect(await tagsOf("Here")).toEqual(["Ocean"])
  })
})

describe("an imported book", () => {
  it("shows an author, a series and a tag of an earlier import once", async () => {
    await imported("One", ["Ann"])
    await imported("Two", ["Ann", "Ann"])

    const book = await books.getBook("Two" as UUID)
    expect(book?.authors.map(({ name }) => name)).toEqual(["Ann"])
    expect(book?.series.map(({ name }) => name)).toEqual(["Lamps"])
    expect(book?.tags.map(({ name }) => name)).toEqual(["Sea stories"])
    expect(
      await db.selectFrom("creator").select("uuid").execute(),
    ).toHaveLength(1)
  })

  it("keeps its author when a server with the same author goes", async () => {
    await upsertServerBooks(
      [serverBook("Theirs", { authors: [{ uuid: "ann", name: "Ann" }] })],
      HOME,
    )
    await imported("Mine", ["Ann"])
    await books.deleteBooksFromServer(HOME)
    await db.deleteFrom("server").where("uuid", "=", HOME).execute()

    const book = await books.getBook("Mine" as UUID)
    expect(book?.authors.map(({ name }) => name)).toEqual(["Ann"])
  })

  it("has its only cover in the player too, but a server's book does not", async () => {
    await imported("Mine")
    await upsertServerBooks([serverBook("Theirs")], HOME)

    expect((await books.getBook("Mine" as UUID))?.audiobookCoverUrl).toBe(
      "books/covers/Mine.jpg",
    )
    expect(
      (await books.getBook("Theirs" as UUID))?.audiobookCoverUrl,
    ).toBeNull()
  })
})
