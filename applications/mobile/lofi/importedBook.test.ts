// LOFI-FORK: tests for a book from Files whose import fails (see FORK.md).
import { type Kysely } from "kysely"
import { beforeEach, expect, it, vi } from "vitest"

import { type DB } from "@/database/schema"

import { openPhone, openStore } from "./testing/bookPhone"

const files = vi.hoisted(() => ({ pages: [] as object[], deleted: 0 }))
vi.mock("expo-router", () => ({ router: { push() {} } }))
vi.mock("@/apple-look/bookRoutes", () => ({ bookHref: () => "/" }))
vi.mock("@/apple-look/goToSection", () => ({ toTheTabs() {} }))
vi.mock("@/modules/podcasts/lastTab", () => ({ tabsAreBare: () => false }))
// Not hoisted: it takes the place of the one in bookPhone.ts.
vi.doMock("@/modules/readium", () => ({
  Storyteller: {},
  areLocatorsEqual: () => true,
  openPublication: () =>
    Promise.resolve({ metadata: { title: "Salt" }, readingOrder: [] }),
  getPositions: () => Promise.resolve(files.pages),
  parseLocalizedString: (name: string) => name,
  readiumToStorytellerAuthors: () => [],
}))
vi.mock("@/store/persistence/files", () => ({
  copyReadaloudToEbook: () => Promise.resolve(),
  deleteImportScratchFiles: () => Promise.resolve(),
  deleteImportedBookFiles: () => {
    files.deleted += 1
    return Promise.resolve()
  },
  getLocalBookExtractedUrl: () => "file:///salt",
  importBookFile: () => Promise.resolve(),
}))

let db: Kysely<DB>
let store: Awaited<ReturnType<typeof openStore>>

beforeEach(async () => {
  files.deleted = 0
  db = await openPhone()
  store = await openStore()
  await import("@/store/listeners/bookImportedListener")
})

async function importSalt() {
  const { bookImported } = await import("@/store/actions")
  store.dispatch(bookImported({ url: "file:///salt.epub" } as never))
  await new Promise((resolve) => setTimeout(resolve, 50))
  return await db.selectFrom("book").select("title").execute()
}

it("a book from Files stands in the library", async () => {
  files.pages = [{ href: "a.xhtml", locations: { totalProgression: 0 } }]
  expect(await importSalt()).toEqual([{ title: "Salt" }])
  expect(files.deleted).toBe(0)
})

it("a book that can't be written down to the end leaves nothing", async () => {
  // Without a first page its place can't be written, which is the last thing that is.
  files.pages = []
  expect(await importSalt()).toEqual([])
  expect(files.deleted).toBe(1)
})
