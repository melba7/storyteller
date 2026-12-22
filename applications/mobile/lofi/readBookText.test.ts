// LOFI-FORK: reading the words of an open book for the search (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type ReadiumLink } from "@/modules/readium/src/Readium.types"

import { readBookText } from "./readBookText"

const { getResource } = vi.hoisted(() => ({ getResource: vi.fn() }))
vi.mock("@/modules/readium", () => ({ getResource }))

const pages: Record<string, string> = {
  "one.xhtml": "<body><p>The lamp burned.</p></body>",
  "two.xhtml": "<body><p>The boat came.</p></body>",
}
const link = (href: string, type = "application/xhtml+xml"): ReadiumLink => ({
  href,
  type,
})

beforeEach(() => {
  getResource.mockReset()
  getResource.mockImplementation((_book: string, { href }: ReadiumLink) =>
    pages[href] === undefined
      ? Promise.reject(new Error("gone"))
      : Promise.resolve(pages[href]),
  )
})

describe("readBookText", () => {
  it("reads the pages in the book's order and leaves out what is no page", async () => {
    const chapters = await readBookText("a-a-a-a-a", "ebook", [
      link("cover.jpg", "image/jpeg"),
      link("one.xhtml"),
      link("gone.xhtml"),
      link("two.xhtml"),
    ])
    expect(chapters.map(({ href, text }) => [href, text])).toEqual([
      ["one.xhtml", "The lamp burned."],
      ["two.xhtml", "The boat came."],
    ])
  })

  it("reads a book once, until another one is searched", async () => {
    const links = [link("one.xhtml")]
    const first = await readBookText("b-b-b-b-b", "ebook", links)
    expect(await readBookText("b-b-b-b-b", "ebook", links)).toBe(first)
    expect(getResource).toHaveBeenCalledTimes(1)
    await readBookText("c-c-c-c-c", "ebook", links)
    await readBookText("b-b-b-b-b", "ebook", links)
    expect(getResource).toHaveBeenCalledTimes(3)
  })

  it("tries again after a book that could not be read at all", async () => {
    const links = [link("gone.xhtml")]
    expect(await readBookText("d-d-d-d-d", "ebook", links)).toEqual([])
    await readBookText("d-d-d-d-d", "ebook", links)
    expect(getResource).toHaveBeenCalledTimes(2)
  })
})
