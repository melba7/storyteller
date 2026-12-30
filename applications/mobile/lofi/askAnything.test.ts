// LOFI-FORK: asking the phone's model a question about an open book (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { askAnything } from "./askAnything"
import { searchChapter } from "./bookSearch"

const { readBookText, recapUnavailable, askBook } = vi.hoisted(() => ({
  readBookText: vi.fn(),
  recapUnavailable: vi.fn(),
  askBook: vi.fn(),
}))
vi.mock("./readBookText", () => ({ readBookText }))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: { recapUnavailable, askBook },
}))

const at = (href: string, progression: number) => ({
  href,
  type: "application/xhtml+xml",
  locations: { progression },
})
const page = (text: string) => `<body><p>${text}</p></body>`

beforeEach(() => {
  vi.resetAllMocks()
  readBookText.mockResolvedValue([
    searchChapter("one.xhtml", page("The lamp burned all night. ".repeat(60))),
    searchChapter(
      "two.xhtml",
      page("The thief took the lamp away. ".repeat(60)),
    ),
  ])
  recapUnavailable.mockResolvedValue(null)
  askBook.mockResolvedValue("The lamp burned all night [1].")
})
const ask = (locator: ReturnType<typeof at>, whole = false) =>
  askAnything("a-a-a-a-a", "ebook", [], locator, "What about the lamp?", whole)

describe("askAnything", () => {
  it("asks with passages up to the place only, and gives the cited ones", async () => {
    const asked = await ask(at("one.xhtml", 0.9))
    const sent: string[] = askBook.mock.calls[0]![1]
    expect(sent.join(" ")).not.toContain("thief")
    expect(asked).toMatchObject({ answer: "The lamp burned all night." })
    expect("sources" in asked && asked.sources).toHaveLength(1)
  })

  it("may read later chapters when the whole book is asked for", async () => {
    await ask(at("one.xhtml", 0.9), true)
    const sent: string[] = askBook.mock.calls[0]![1]
    expect(sent.join(" ")).toContain("thief")
  })

  it("says why when the phone's model can't answer", async () => {
    recapUnavailable.mockResolvedValue("Turn on Apple Intelligence.")
    expect(await ask(at("one.xhtml", 0.5))).toEqual({
      why: "Turn on Apple Intelligence.",
    })
    recapUnavailable.mockResolvedValue(null)
    askBook.mockResolvedValue(null)
    expect(await ask(at("one.xhtml", 0.5))).toMatchObject({
      why: "The iPhone’s model would not answer this one.",
    })
    askBook.mockRejectedValue(new Error("busy"))
    expect(await ask(at("one.xhtml", 0.5))).toEqual({
      why: "Try again in a moment.",
      again: true,
    })
  })

  it("reads only the first page at the start of a book", async () => {
    await ask(at("one.xhtml", 0))
    const sent: string[] = askBook.mock.calls[0]![1]
    expect(sent.join(" ").length).toBeLessThanOrEqual(1500)
  })

  it("says so when the place is not in the book", async () => {
    expect(await ask(at("gone.xhtml", 0.5))).toEqual({
      why: "The words of this book can’t be read.",
    })
    expect(askBook).not.toHaveBeenCalled()
  })
})
