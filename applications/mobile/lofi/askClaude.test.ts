import { afterEach, describe, expect, it, vi } from "vitest"

import { askClaude, claudeRequest } from "./askClaude"

vi.mock("expo-secure-store", () => ({}))

afterEach(() => {
  vi.unstubAllGlobals()
})

function answering(status: number, body: unknown) {
  const sent: { url: string; body: Record<string, unknown> }[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      sent.push({ url, body: JSON.parse(String(init.body)) })
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json" },
        }),
      )
    }),
  )
  return sent
}

const message = (text: string, stop_reason = "end_turn") => ({
  id: "msg_1",
  type: "message",
  role: "assistant",
  model: "claude-opus-5-6",
  content: [{ type: "text", text }],
  stop_reason,
  usage: { input_tokens: 10, output_tokens: 5 },
})

describe("claudeRequest", () => {
  it("numbers the passages and marks the reader's place", () => {
    const { system, prompt } = claudeRequest(
      "Who lit it?",
      ["A.", "B."],
      false,
      "",
    )
    expect(prompt).toContain("[1] A.\n\n[2] B.\n(The reader is here.)")
    expect(prompt).toContain("The reader asks: Who lit it?")
    expect(prompt).toContain('"Quotes:"')
    expect(system).toContain("Never say or guess what happens after")
  })

  it("has no place and its own words for the whole book, and hands on the question before", () => {
    const { system, prompt } = claudeRequest(
      "Why?",
      ["A."],
      true,
      "Who?\nNobody.",
    )
    expect(prompt).not.toContain("(The reader is here.)")
    expect(prompt).toContain("Asked and answered just before:\nWho?\nNobody.")
    expect(prompt).toContain("The passages found do not tell.")
    expect(system).toContain("from anywhere in the book")
  })
})

describe("askClaude", () => {
  it("asks Claude with the key and gives its words back", async () => {
    const sent = answering(200, message("Quotes: x [1]\nAnswer: Bill."))
    await expect(
      askClaude("sk-test", "Who?", ["A."], false, ""),
    ).resolves.toEqual({
      answer: "Quotes: x [1]\nAnswer: Bill.",
    })
    expect(sent[0]!.url).toContain("api.anthropic.com/v1/messages")
    expect(sent[0]!.body["model"]).toBe("claude-opus-5-6")
    expect(sent[0]!.body["fallbacks"]).toBe("default")
  })

  it("says when the key is wrong", async () => {
    answering(401, {
      type: "error",
      error: { type: "authentication_error", message: "invalid x-api-key" },
    })
    await expect(askClaude("bad", "Who?", ["A."], false, "")).resolves.toEqual({
      why: "Claude did not accept your key.",
      key: true,
    })
  })

  it("says when Claude refused", async () => {
    answering(200, message("", "refusal"))
    await expect(askClaude("sk", "Who?", ["A."], false, "")).resolves.toEqual({
      why: "Claude would not answer this one.",
    })
  })

  it("offers to try again when there is no connection", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Network request failed"))),
    )
    const asked = await askClaude("sk", "Who?", ["A."], false, "")
    expect(asked).toMatchObject({ again: true })
    expect("why" in asked && asked.why).toContain("can’t be reached")
  })
})
