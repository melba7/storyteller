// LOFI-FORK: asking the phone's model for the recap of a book (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { searchChapter } from "./bookSearch"
import { tellRecap } from "./tellRecap"

const { readBookText, recapUnavailable, retellBook } = vi.hoisted(() => ({
  readBookText: vi.fn(),
  recapUnavailable: vi.fn(),
  retellBook: vi.fn(),
}))
vi.mock("./readBookText", () => ({ readBookText }))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: { recapUnavailable, retellBook },
}))

const bookUuid = "a-a-a-a-a"
const at = (progression: number) => ({
  href: "one.xhtml",
  type: "application/xhtml+xml",
  locations: { progression },
})
const text = "The lamp had burned for eleven winters. ".repeat(100)

beforeEach(() => {
  vi.resetAllMocks()
  readBookText.mockResolvedValue([
    searchChapter("one.xhtml", `<body><p>${text}</p></body>`),
  ])
  recapUnavailable.mockResolvedValue(null)
  retellBook.mockResolvedValue("The lamp burned.")
})

describe("tellRecap", () => {
  it("asks with the words before the place, once for each place", async () => {
    const told = await tellRecap(bookUuid, "ebook", [], at(0.5))
    expect(told).toEqual({ text: "The lamp burned." })
    expect(retellBook).toHaveBeenCalledExactlyOnceWith(
      text.slice(0, 2000).trim(),
      "",
    )
    await tellRecap(bookUuid, "ebook", [], at(0.5))
    expect(retellBook).toHaveBeenCalledTimes(1)
    await tellRecap(bookUuid, "ebook", [], at(0.75))
    expect(retellBook).toHaveBeenCalledTimes(2)
  })

  it("says why when there is nothing to tell or no one to tell it", async () => {
    expect(await tellRecap(bookUuid, "ebook", [], at(0.1))).toEqual({
      why: "You are only at the start of this book.",
    })
    recapUnavailable.mockResolvedValue("Apple Intelligence is off")
    expect(await tellRecap(bookUuid, "ebook", [], at(0.6))).toEqual({
      why: "Apple Intelligence is off",
    })
    readBookText.mockResolvedValue([])
    expect(await tellRecap(bookUuid, "ebook", [], at(0.6))).toEqual({
      why: "The words of this book can't be read.",
    })
  })

  it("can be asked again after a failure", async () => {
    retellBook.mockRejectedValueOnce(new Error("busy"))
    expect(await tellRecap(bookUuid, "ebook", [], at(0.8))).toEqual({
      why: "The recap did not work. Try again in a moment.",
      again: true,
    })
    retellBook.mockResolvedValueOnce(null)
    expect(await tellRecap(bookUuid, "ebook", [], at(0.8))).toEqual({
      why: "The iPhone's model would not retell these pages.",
    })
  })
})
