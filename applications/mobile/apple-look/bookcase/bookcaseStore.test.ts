// LOFI-FORK: the bookcase's shelves and order, kept on the phone (see docs/PLAN.md BS1, FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { EMPTY_BOOKCASE, addShelf, hideBook } from "./bookcase"

const disk = vi.hoisted(() => ({
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
}))
vi.mock("@react-native-async-storage/async-storage", () => ({ default: disk }))
vi.mock("react", () => ({
  useSyncExternalStore: (subscribe: (it: () => void) => void, get: () => T) => {
    subscribe(() => {})
    return get()
  },
}))
type T = unknown

const KEPT = addShelf(EMPTY_BOOKCASE, "Beach", "own-1")
const saved = () =>
  disk.setItem.mock.calls.map(([, value]) => JSON.parse(value) as typeof KEPT)

async function freshStore() {
  vi.resetModules()
  return import("./bookcaseStore")
}

beforeEach(() => {
  vi.clearAllMocks()
  disk.setItem.mockResolvedValue()
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

describe("changeBookcase", () => {
  it("keeps Mo's shelves when something changes before they are read", async () => {
    const answer = Promise.withResolvers<string | null>()
    disk.getItem.mockReturnValue(answer.promise)
    const { changeBookcase, useSavedBookcase } = await freshStore()
    // A download that was asked for as the app starts, before Books was ever opened.
    changeBookcase((it) => hideBook(it, "a"))
    expect(useSavedBookcase().hidden).toEqual(["a"])
    expect(saved()).toEqual([])
    answer.resolve(JSON.stringify(KEPT))
    await vi.waitFor(() => expect(saved()).toHaveLength(1))
    expect(saved()[0]).toEqual({ ...KEPT, hidden: ["a"] })
    expect(useSavedBookcase()).toEqual({ ...KEPT, hidden: ["a"] })
  })

  it("does not write over the shelves when they could not be read", async () => {
    disk.getItem.mockRejectedValueOnce(new Error("locked"))
    disk.getItem.mockResolvedValueOnce(JSON.stringify(KEPT))
    const { changeBookcase, useSavedBookcase } = await freshStore()
    useSavedBookcase()
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalled())
    changeBookcase((it) => hideBook(it, "a"))
    await vi.waitFor(() => expect(saved()).toHaveLength(1))
    expect(saved()[0]?.own).toEqual(KEPT.own)
  })

  it("writes nothing when nothing changed", async () => {
    disk.getItem.mockResolvedValue(JSON.stringify(KEPT))
    const { changeBookcase, useSavedBookcase } = await freshStore()
    useSavedBookcase()
    await vi.waitFor(() => expect(useSavedBookcase()).toEqual(KEPT))
    changeBookcase((it) => it)
    changeBookcase((it) => hideBook(it, "a"))
    expect(saved()).toHaveLength(1)
  })
})
