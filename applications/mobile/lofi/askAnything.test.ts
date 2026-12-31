// LOFI-FORK: asking the phone's model a question about an open book (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type AskPlace, type AskWhat, askAnything } from "./askAnything"
import { searchChapter } from "./bookSearch"

const { readBookText, recapUnavailable, askBook, askClaude } = vi.hoisted(
  () => ({
    readBookText: vi.fn(),
    recapUnavailable: vi.fn(),
    askBook: vi.fn(),
    askClaude: vi.fn(),
  }),
)
vi.mock("expo-secure-store", () => ({}))
vi.mock("./askClaude", async (actual) => ({
  ...(await actual<typeof import("./askClaude")>()),
  askClaude,
}))
vi.mock("./readBookText", () => ({ readBookText }))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: { recapUnavailable, askBook },
}))

const at = (href: string, progression: number, position?: number) => ({
  href,
  type: "application/xhtml+xml",
  locations: { progression, ...(position ? { position } : {}) },
})
const page = (text: string) => `<body><p>${text}</p></body>`
const lamp = "The lamp burned all night. ".repeat(60)

beforeEach(() => {
  vi.resetAllMocks()
  readBookText.mockResolvedValue([
    searchChapter("one.xhtml", page(lamp)),
    searchChapter(
      "two.xhtml",
      page("The thief took the lamp away. ".repeat(60)),
    ),
  ])
  recapUnavailable.mockResolvedValue(null)
  askBook.mockResolvedValue("The lamp burned all night [1].")
})
const ask = (place: AskPlace, what: Partial<AskWhat> = {}) =>
  askAnything("a-a-a-a-a", "ebook", [], place, {
    question: "What about the lamp?",
    ...what,
  })
const sent = (call = 0): string => askBook.mock.calls[call]![1].join(" ")

describe("askAnything with Claude", () => {
  it("asks Claude with the key and more of the book, not the iPhone", async () => {
    askClaude.mockResolvedValue({ answer: "Quotes: x [2]\nAnswer: It burned." })
    const asked = await ask(
      { locator: at("one.xhtml", 0.9) },
      { claude: "sk-test" },
    )
    expect(askBook).not.toHaveBeenCalled()
    expect(recapUnavailable).not.toHaveBeenCalled()
    const [key, , texts, whole] = askClaude.mock.calls[0]!
    expect(key).toBe("sk-test")
    expect(whole).toBe(false)
    expect((texts as string[]).join(" ")).not.toContain("thief")
    expect((texts as string[]).length).toBeGreaterThan(2)
    expect(asked).toMatchObject({ answer: "It burned.", online: true })
    expect("upTo" in asked && asked.upTo?.chapter).toBe(0)
  })

  it("passes on why Claude did not answer", async () => {
    askClaude.mockResolvedValue({
      why: "Claude did not accept your key.",
      key: true,
    })
    expect(
      await ask({ locator: at("one.xhtml", 0.9) }, { claude: "bad" }),
    ).toEqual({ why: "Claude did not accept your key.", key: true })
  })
})

describe("askAnything", () => {
  it("asks with passages up to the place only, and gives the cited ones", async () => {
    const asked = await ask({ locator: at("one.xhtml", 0.9) })
    expect(sent()).not.toContain("thief")
    expect(askBook.mock.calls[0]![2]).toBe(false)
    expect(asked).toMatchObject({ answer: "The lamp burned all night." })
    expect("sources" in asked && asked.sources).toHaveLength(1)
  })

  it("may read later chapters when the whole book is asked for, and says so", async () => {
    await ask({ locator: at("one.xhtml", 0.9) }, { whole: true })
    expect(sent()).toContain("thief")
    expect(askBook.mock.calls[0]![2]).toBe(true)
  })

  it("counts fewer letters of the page as read when the text is large", async () => {
    // The page told its place: what is on the screen counts as read, less of it with large letters.
    await ask({ locator: at("one.xhtml", 0.25, 3), scale: 1.5 })
    const shown = lamp.length * 0.25 + 1500 / 1.5 ** 2
    expect(sent().length).toBeLessThanOrEqual(shown + 30)
  })

  it("stays at the place from before a passage that was opened", async () => {
    // The listener read to the end of chapter one and looked back at its start.
    await ask({
      locator: at("one.xhtml", 0.01, 1),
      returnTo: at("one.xhtml", 0.99, 9),
      find: { chapter: 0, at: 0, end: 30, marks: [] },
    })
    expect(sent().length).toBeGreaterThan(lamp.length * 0.8)
  })

  it("hands on the question before", async () => {
    await ask(
      { locator: at("one.xhtml", 0.9) },
      { earlier: { question: "Who lit it?", answer: "Nobody knows." } },
    )
    expect(askBook.mock.calls[0]![3]).toBe("Who lit it?\nNobody knows.")
  })

  it("asks again with fewer passages when the model would not read them", async () => {
    readBookText.mockResolvedValue([
      searchChapter(
        "one.xhtml",
        page("The lamp burned all night. ".repeat(600)),
      ),
    ])
    askBook.mockResolvedValueOnce(null).mockResolvedValueOnce("It burned [1].")
    const asked = await ask({ locator: at("one.xhtml", 0.9) })
    expect(askBook).toHaveBeenCalledTimes(2)
    expect(askBook.mock.calls[1]![1].length).toBeLessThan(
      askBook.mock.calls[0]![1].length,
    )
    expect(asked).toMatchObject({ answer: "It burned." })
  })

  it("says why when the phone's model can't answer", async () => {
    recapUnavailable.mockResolvedValue("Turn on Apple Intelligence.")
    expect(await ask({ locator: at("one.xhtml", 0.5) })).toEqual({
      why: "Turn on Apple Intelligence.",
    })
    recapUnavailable.mockResolvedValue(null)
    askBook.mockResolvedValue(null)
    expect(await ask({ locator: at("one.xhtml", 0.5) })).toMatchObject({
      why: "The iPhone’s model would not answer this one.",
    })
    askBook.mockRejectedValue(new Error("busy"))
    expect(await ask({ locator: at("one.xhtml", 0.5) })).toEqual({
      why: "Try again in a moment.",
      again: true,
    })
  })

  it("says so when the place is not in the book", async () => {
    expect(await ask({ locator: at("gone.xhtml", 0.5) })).toEqual({
      why: "The words of this book can’t be read.",
    })
    expect(askBook).not.toHaveBeenCalled()
  })
})
