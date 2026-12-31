// LOFI-FORK: tests for what a tap on a download starts (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type DownloadInfo } from "@/modules/podcasts/index"

const native = vi.hoisted(() => {
  let onChange: (change: unknown) => void = () => undefined
  return {
    download: vi.fn(async (..._: unknown[]) => undefined),
    listDownloads: async () => [],
    addListener: (_: string, listener: typeof onChange) => {
      onChange = listener
    },
    say: (change: DownloadInfo) => {
      onChange(change)
    },
  }
})
vi.mock("react-native", () => ({ Alert: { alert: vi.fn() } }))
vi.mock("@/modules/podcasts/index", () => ({ Podcasts: native }))
vi.mock("@/modules/podcasts/db", () => ({
  getShow: async () => ({ language: "en", imageUrl: null }),
}))
// The first screen that listens starts the reading; here nothing is drawn.
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useSyncExternalStore: (
    subscribe: (listener: () => void) => void,
    read: () => unknown,
  ) => {
    subscribe(() => undefined)
    return read()
  },
}))

const episode = {
  id: "episode",
  showId: "show",
  title: "Harbour",
  audioUrl: "https://example.org/a.mp3",
  audioType: "audio/mpeg",
}
/** Whether the download that was started waits for Wi-Fi, as the app's own do. */
const automatic = () => native.download.mock.calls.map((call) => call[3])

beforeEach(() => {
  native.download.mockClear()
})

describe("a download that is brought back", () => {
  it.each([true, false])(
    "waits for Wi-Fi if it did before (%s), also once it is gone",
    async (before) => {
      const { isAutomatic, pressDownload, useDownloadMap } =
        await import("./useDownloads")
      useDownloadMap()
      const state = { episodeId: episode.id, updatedAt: 0 }
      native.say({ ...state, state: "queued", automatic: before })
      const was = isAutomatic(episode.id)
      native.say({ ...state, state: "none" } as never)
      pressDownload("download", episode, was)
      await vi.waitFor(() => expect(automatic()).toEqual([before]))
    },
  )

  it("is the listener's own when they ask for one", async () => {
    const { pressDownload } = await import("./useDownloads")
    pressDownload("download", episode)
    await vi.waitFor(() => expect(automatic()).toEqual([false]))
  })
})
