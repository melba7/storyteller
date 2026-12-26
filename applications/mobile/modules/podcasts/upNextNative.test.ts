// LOFI-FORK: the podcasts section's Up Next (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type UpNextItem } from "./index"

const item = (id: string) => ({ id }) as UpNextItem

/** Swift's queue (PodcastKit's UpNext.swift) with what these functions need of it. */
let queue: string[] = []
let playing: string | null = null

vi.mock("./index", () => ({
  Podcasts: {
    listUpNext: () => Promise.resolve(queue.map(item)),
    addToUpNext: ({ id }: UpNextItem, place: "next" | "last") => {
      if (id !== playing) {
        const others = queue.filter((other) => other !== id)
        queue = place === "next" ? [id, ...others] : [...others, id]
      }
      return Promise.resolve()
    },
    moveInUpNext: (from: number, to: number) => {
      const others = queue.toSpliced(from, 1)
      queue = others.toSpliced(to, 0, ...queue.slice(from, from + 1))
      return Promise.resolve()
    },
    removeFromUpNext: (id: string) => {
      queue = queue.filter((other) => other !== id)
      return Promise.resolve()
    },
  },
}))

const { putBackInUpNext, removeFromUpNext } = await import("./upNextNative")

describe("an episode that is put back into Up Next", () => {
  beforeEach(() => {
    queue = ["a", "b", "c", "d"]
    playing = null
  })

  it("stands where it was", async () => {
    for (const [place, id] of ["a", "b", "c", "d"].entries()) {
      await removeFromUpNext(id)
      expect(queue).not.toContain(id)
      await putBackInUpNext(item(id), place)
      expect(queue).toEqual(["a", "b", "c", "d"])
    }
  })

  it("stays away when it plays by now, and moves no other", async () => {
    await removeFromUpNext("c")
    playing = "c"
    await putBackInUpNext(item("c"), 2)
    expect(queue).toEqual(["a", "b", "d"])
  })
})
