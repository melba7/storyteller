// LOFI-FORK: the podcasts section's tests (see FORK.md).
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("./dbFeeds", () => ({
  cacheGet: async () => null,
  cachePut: async () => {},
}))
vi.mock("./transcriptsNative", () => ({
  getTranscript: async () => null,
  getPartialTranscript: async () => null,
}))

import { fetchTranscriptText } from "./transcriptLoad"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe("fetchTranscriptText", () => {
  it("gives up on a server that never answers", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("fetch", () => new Promise(() => {}))
    const outcome = fetchTranscriptText("https://example.com/t.vtt").then(
      () => "answered",
      (error: Error) => error.message,
    )
    await vi.advanceTimersByTimeAsync(12_000)
    expect(await outcome).toMatch(/couldn't be loaded/)
  })

  it("refuses a file whose announced size is too big without reading it", async () => {
    const text = vi.fn(async () => "never read")
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      headers: new Headers({ "content-length": "16000000" }),
      text,
    }))
    await expect(
      fetchTranscriptText("https://example.com/t.vtt"),
    ).rejects.toThrow(/too big/)
    expect(text).not.toHaveBeenCalled()
  })

  it("returns the text of a normal answer", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      headers: new Headers(),
      text: async () => "hello",
    }))
    expect(await fetchTranscriptText("https://example.com/t.vtt")).toBe("hello")
  })
})
