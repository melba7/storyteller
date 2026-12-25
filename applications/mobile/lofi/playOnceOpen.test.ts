// LOFI-FORK: tests for playing a book as soon as it is open (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type UUID } from "@/uuid"

const phone = vi.hoisted(() => ({
  plays: 0,
  /** Every skip of the player, in seconds. */
  skips: [] as number[],
  alerts: 0,
  closePage: () => {},
}))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
// A page is a hook that runs once, and is closed by hand.
vi.mock("react", () => ({
  useEffect: (effect: () => () => void) => {
    phone.closePage = effect()
  },
}))
vi.mock("expo-router", () => ({ router: {} }))
vi.mock("react-native", () => ({ Alert: { alert: () => phone.alerts++ } }))
vi.mock("@/modules/readium", () => ({
  Storyteller: {
    play: () => {
      phone.plays++
      return Promise.resolve()
    },
    seekBy: (seconds: number) => {
      phone.skips.push(seconds)
      return Promise.resolve()
    },
  },
}))
vi.mock("@/store/slices/bookshelfSlice", () => ({
  bookshelfSlice: { actions: { miniPlayerWidgetSwiped: () => ({}) } },
}))

import { endLoadingOnFailure } from "./bookOpenFailure"
import { useBookPlayerPage } from "./bookPlayerPage"
import { playOnceOpen, skipOnceOpen } from "./playOnceOpen"

type Book = {
  bookUuid: UUID
  format: "readaloud" | "ebook" | "audiobook"
}
const lamp: Book = { bookUuid: "lamp" as UUID, format: "readaloud" }
const road: Book = { bookUuid: "road" as UUID, format: "readaloud" }

/** Opens a book as the store does. It ends when `finish` or `fail` is called. */
function open(payload: Book) {
  const cancelled = new AbortController()
  let finish = () => {}
  let fail = () => {}
  const loading = new Promise<void>((resolve, reject) => {
    finish = resolve
    fail = () => {
      reject(new Error("Gone"))
    }
  })
  const done = endLoadingOnFailure(() => loading)(
    { payload },
    {
      signal: cancelled.signal,
      dispatch: () => {},
      getState: () => ({ bookshelf: { isAudioLoading: true } }),
    },
  ).catch(() => {})
  return {
    cancel: () => {
      cancelled.abort()
      fail()
      return done
    },
    ends: () => {
      finish()
      return done
    },
    fails: () => {
      fail()
      return done
    },
  }
}

beforeEach(() => {
  phone.plays = 0
  phone.skips = []
  phone.alerts = 0
})

describe("a book that is to play once it is open", () => {
  it("plays when its opening has ended, not before", async () => {
    playOnceOpen(lamp)
    const opening = open(lamp)
    await Promise.resolve()
    expect(phone.plays).toBe(0)
    await opening.ends()
    expect(phone.plays).toBe(1)
  })

  it("does so once: opened again later, it waits for a tap", async () => {
    playOnceOpen(lamp)
    await open(lamp).ends()
    await open(lamp).ends()
    expect(phone.plays).toBe(1)
  })

  it("plays after a second opening took the place of the first", async () => {
    playOnceOpen(lamp)
    const first = open(lamp)
    const second = open(lamp)
    await first.cancel()
    expect(phone.plays).toBe(0)
    await second.ends()
    expect(phone.plays).toBe(1)
  })

  it("does not play when another book was opened instead", async () => {
    playOnceOpen(lamp)
    await open(road).ends()
    await open(lamp).ends()
    expect(phone.plays).toBe(0)
  })

  it("does not play its audiobook when the read-aloud was asked for", async () => {
    playOnceOpen(lamp)
    await open({ ...lamp, format: "audiobook" }).ends()
    expect(phone.plays).toBe(0)
  })

  it("does not play after a failure, also not when it opens later", async () => {
    playOnceOpen(lamp)
    await open(lamp).fails()
    expect(phone.alerts).toBe(1)
    await open(lamp).ends()
    expect(phone.plays).toBe(0)
  })
})

describe("a book that is to skip once it is open", () => {
  it("skips from its place when its opening has ended, and does not play", async () => {
    skipOnceOpen(lamp, -15)
    const opening = open(lamp)
    await Promise.resolve()
    expect(phone.skips).toEqual([])
    await opening.ends()
    expect(phone.skips).toEqual([-15])
    expect(phone.plays).toBe(0)
  })

  it("counts every touch until then, and still plays when that was asked for too", async () => {
    skipOnceOpen(lamp, 30)
    skipOnceOpen(lamp, 30)
    playOnceOpen(lamp)
    skipOnceOpen(lamp, -15)
    await open(lamp).ends()
    expect(phone.skips).toEqual([45])
    expect(phone.plays).toBe(1)
  })

  it("does not skip in another book, nor when the same one opens again later", async () => {
    skipOnceOpen(lamp, 30)
    await open(road).ends()
    await open(lamp).ends()
    expect(phone.skips).toEqual([])
  })
})

it("a failure is told once: by the player's page while it is there, else by an alert", async () => {
  useBookPlayerPage()
  await open(lamp).fails()
  expect(phone.alerts).toBe(0)
  phone.closePage()
  await open(lamp).fails()
  expect(phone.alerts).toBe(1)
})

it("a book that is opened by hand stays quiet", async () => {
  await open(lamp).ends()
  expect(phone.plays).toBe(0)
})
