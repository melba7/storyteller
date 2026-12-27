// LOFI-FORK: tests for asking the Mac for scene sounds (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type LinkedFileRead } from "@/modules/lofi-score"

import { REQUESTS_FILE, parseRequests, requestsText } from "./sceneSounds"
import { useSceneSounds } from "./useSceneSounds"

/** The linked folder: its files, and whether iCloud has them on the phone. */
const folder = vi.hoisted(() => ({
  files: new Map<string, string>(),
  away: undefined as "notDownloaded" | "unreadable" | "folderGone" | undefined,
}))

/** Whether the page opens just now: only then its effect runs, once. */
const page = vi.hoisted(() => ({ opens: false }))

vi.mock("react", () => ({
  useCallback: (run: unknown) => run,
  useEffect: (run: () => () => void) => page.opens && run()(),
  useRef: (first: unknown) => ({ current: first }),
  useSyncExternalStore: (_: unknown, read: () => unknown) => read(),
}))
vi.mock("@/logger", () => ({ logger: { error: vi.fn() } }))
vi.mock("@/modules/lofi-score", () => ({
  LofiScore: {
    readLinkedFolderFileStatus: (path: string): Promise<LinkedFileRead> => {
      const text = folder.files.get(path)
      if (text === undefined) return Promise.resolve({ status: "missing" })
      if (folder.away === "unreadable")
        return Promise.resolve({ status: "unreadable", message: "No line." })
      return Promise.resolve(
        folder.away ? { status: folder.away } : { status: "found", text },
      )
    },
    writeLinkedFolderFile: (path: string, text: string) => {
      if (folder.away === "folderGone")
        return Promise.resolve({ status: "folderGone" })
      folder.files.set(path, text)
      return Promise.resolve({ status: "written" })
    },
    syncSoundsFolder: () => Promise.resolve(null),
  },
}))

const LINKED = { name: "LofiMusic", syncing: false } as Parameters<
  typeof useSceneSounds
>[0]
const asked = (uuid: string) => ({ uuid, title: uuid, askedAt: 1 })
const inFile = () =>
  parseRequests({
    status: "found",
    text: folder.files.get(REQUESTS_FILE) ?? "",
  }).map((r) => r.uuid)
/** The hook as a page of a book has it. React is a small stand-in here, so it is only a function. */
const drawn = useSceneSounds
/** The page of a book opens, and what it reads has been read. */
async function open() {
  page.opens = true
  drawn(LINKED)
  page.opens = false
  await new Promise((done) => setTimeout(done, 0))
  return drawn(LINKED)
}

beforeEach(() => {
  folder.files.clear()
  folder.away = undefined
})

describe("asking the Mac for a book's scene sounds", () => {
  it("adds the book to those asked for before", async () => {
    folder.files.set(REQUESTS_FILE, requestsText([asked("dune")]))
    const book = await open()
    expect(await book.ask({ uuid: "trial", title: "trial" }, true)).toBeNull()
    expect(inFile()).toEqual(["dune", "trial"])
  })

  it.each(["notDownloaded", "unreadable"] as const)(
    "keeps the earlier asks while their file is %s",
    async (away) => {
      folder.files.set(REQUESTS_FILE, requestsText([asked("dune")]))
      folder.away = away
      const book = await open()
      await book.ask({ uuid: "trial", title: "trial" }, true)
      expect(inFile()).toContain("dune")

      folder.away = undefined
      await book.ask({ uuid: "trial", title: "trial" }, true)
      expect(inFile()).toEqual(["dune", "trial"])
    },
  )

  it("says no longer that the folder is gone once it was picked again", async () => {
    folder.files.set(REQUESTS_FILE, requestsText([asked("dune")]))
    folder.away = "folderGone"
    const book = await open()
    await book.ask({ uuid: "trial", title: "trial" }, true)
    expect((await open()).problem).toContain("Pick it again")

    folder.away = undefined
    expect((await open()).problem).toBeNull()
  })
})
