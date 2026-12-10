// LOFI-FORK: tests for how a book's score is fetched from the server (see FORK.md).
//
// The hook's file lives in lofi/, which the test runner does not look in, so this test sits next
// to the other lofi-score tests. The screens' store, the logger and React are replaced.
import { beforeEach, describe, expect, it, vi } from "vitest"

const installBookScore = vi.hoisted(() =>
  vi.fn<(uuid: string, score: string) => Promise<unknown>>(),
)

vi.mock("react", () => ({ useEffect: () => {}, useState: () => [0, () => {}] }))
vi.mock("@/logger", () => ({
  logger: { info: () => {}, error: () => {} },
}))
vi.mock("@/store/localApi", () => ({
  useGetBookQuery: () => ({}),
  useGetServerAccessTokenQuery: () => ({}),
  useGetServerQuery: () => ({}),
}))
vi.mock("@/modules/lofi-score", () => ({ LofiScore: { installBookScore } }))

import { fetchBookScore } from "@/lofi/useBookScore"

/** A server that answers with the given status and body. */
const server = (status: number, body = "{}") =>
  vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch

describe("fetchBookScore", () => {
  beforeEach(() => {
    installBookScore.mockReset()
    installBookScore.mockResolvedValue({})
  })

  it("installs a score the server sends", async () => {
    const result = await fetchBookScore(
      "b1",
      "https://s.example/",
      "t",
      server(200, "score"),
    )
    expect(result).toBe("installed")
    expect(installBookScore).toHaveBeenCalledWith("b1", "score")
  })

  it("takes a score the app rejects as none, so it is asked again in an hour and not in a minute", async () => {
    installBookScore.mockRejectedValue(new Error("unsupported format"))
    const result = await fetchBookScore(
      "b1",
      "https://s.example",
      "t",
      server(200, "score"),
    )
    expect(result).toBe("none")
  })

  it("takes a book without a score as none", async () => {
    expect(
      await fetchBookScore("b1", "https://s.example", "t", server(404)),
    ).toBe("none")
    expect(installBookScore).not.toHaveBeenCalled()
  })

  it("still throws on a server error, which is tried again in a minute", async () => {
    await expect(
      fetchBookScore("b1", "https://s.example", "t", server(500)),
    ).rejects.toThrow("HTTP 500")
  })

  it("still throws when the request itself fails", async () => {
    const offline = vi.fn(async () => {
      throw new Error("offline")
    }) as unknown as typeof fetch
    await expect(
      fetchBookScore("b1", "https://s.example", "t", offline),
    ).rejects.toThrow("offline")
  })
})
