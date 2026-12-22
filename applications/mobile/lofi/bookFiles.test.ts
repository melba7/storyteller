// The files of the books on the phone, on a real folder: what goes with one format of a book, and
// covers that are kept at the same time.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"

import { type UUID } from "@/uuid"

const phone = await vi.hoisted(async () => {
  const { mkdtempSync } = await import("node:fs")
  const { tmpdir } = await import("node:os")
  const { join } = await import("node:path")
  const { pathToFileURL } = await import("node:url")
  Object.assign(globalThis, { __DEV__: false })
  const path = mkdtempSync(join(tmpdir(), "books-"))
  return { path, url: `${pathToFileURL(path).toString()}/` }
})

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }))
vi.mock("@/database/books", () => ({}))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
vi.mock("@/modules/readium", () => ({}))
vi.mock("expo-file-system", async () => {
  const fs = await import("node:fs")
  const { dirname, join } = await import("node:path")
  const { fileURLToPath, pathToFileURL } = await import("node:url")
  class Entry {
    readonly path: string
    constructor(uri: string) {
      this.path = fileURLToPath(uri)
    }
    get uri() {
      return pathToFileURL(this.path).toString()
    }
    get exists() {
      return fs.existsSync(this.path)
    }
    get parentDirectory() {
      return new Entry(pathToFileURL(dirname(this.path)).toString())
    }
    create() {
      fs.mkdirSync(this.path, { recursive: true })
    }
    delete() {
      fs.rmSync(this.path, { recursive: true })
    }
    list() {
      return fs
        .readdirSync(this.path)
        .map((name) => new Entry(pathToFileURL(join(this.path, name)).href))
    }
  }
  return { Directory: Entry, File: Entry }
})
vi.mock("expo-file-system/legacy", async () => {
  const { copyFile, mkdir, rm, stat } = await import("node:fs/promises")
  const { fileURLToPath } = await import("node:url")
  return {
    documentDirectory: phone.url,
    copyAsync: ({ from, to }: { from: string; to: string }) =>
      copyFile(fileURLToPath(from), fileURLToPath(to)),
    deleteAsync: (uri: string) =>
      rm(fileURLToPath(uri), { recursive: true, force: true }),
    getInfoAsync: (uri: string) =>
      stat(fileURLToPath(uri)).then(
        () => ({ exists: true }),
        () => ({ exists: false }),
      ),
    // As on the phone: a folder that is there already is an error without `intermediates`.
    makeDirectoryAsync: async (
      uri: string,
      { intermediates = false }: { intermediates?: boolean },
    ) => {
      await mkdir(fileURLToPath(uri), { recursive: intermediates })
    },
  }
})
vi.mock("expo-image", () => ({
  Image: {
    getCachePathAsync: (url: string) =>
      Promise.resolve(`${phone.path}/cache/${url}`),
  },
}))

const fs = await import("node:fs")
const { File } = await import("expo-file-system")
const {
  deleteLocalBookFiles,
  getLocalBookArchiveUrl,
  getLocalBookCoverUrl,
  getLocalBookExtractedUrl,
} = await import("@/store/persistence/files")
const { keepCover } = await import("./keptBooks")

const BOOK = "One" as UUID

beforeEach(() => {
  fs.rmSync(phone.path, { recursive: true, force: true })
  fs.mkdirSync(`${phone.path}/cache`, { recursive: true })
})

afterAll(() => {
  fs.rmSync(phone.path, { recursive: true, force: true })
})

/** The folder that a download of this format is saved in, made when it starts. */
function folderFor(format: "ebook" | "audiobook") {
  const folder = new File(getLocalBookArchiveUrl(BOOK, format)).parentDirectory
  folder.create({ idempotent: true, intermediates: true })
  return folder
}

describe("removing one format of a book", () => {
  it("leaves the folder that another format is being downloaded into", async () => {
    const audiobook = folderFor("audiobook")
    const ebook = folderFor("ebook")
    fs.mkdirSync(new URL(getLocalBookExtractedUrl(BOOK, "ebook")), {
      recursive: true,
    })
    await deleteLocalBookFiles(BOOK, "ebook")
    expect(ebook.exists).toBe(false)
    expect(audiobook.exists).toBe(true)
    expect(fs.readdirSync(`${phone.path}/books/extracted`)).toEqual([])
  })

  it("leaves nothing behind when it was the last one", async () => {
    folderFor("ebook")
    await deleteLocalBookFiles(BOOK, "ebook")
    expect(fs.readdirSync(`${phone.path}/books/archives`)).toEqual([])
  })
})

it("keeps the covers of several books at the same time", async () => {
  const titles = ["One", "Two", "Three"]
  for (const title of titles) {
    fs.writeFileSync(`${phone.path}/cache/${title}`, title)
  }
  const kept = await Promise.all(
    titles.map((title) =>
      keepCover(title, getLocalBookCoverUrl(title as UUID)),
    ),
  )
  expect(kept).toEqual(titles.map((title) => `books/covers/${title}.jpg`))
  expect(fs.readdirSync(`${phone.path}/books/covers`)).toHaveLength(3)
})
