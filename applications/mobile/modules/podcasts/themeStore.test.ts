// LOFI-FORK: the podcasts section's theme choice (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { DEFAULT_CHOICE, serializeChoice } from "./theme"
import { THEME_KEY, createThemeStore } from "./themeStore"

const CHOSEN = {
  mode: "theme" as const,
  theme: "dark",
  lightTheme: "light",
  darkTheme: "dark",
}

function storage(saved: string | null) {
  return {
    getItem: vi.fn(() => Promise.resolve(saved)),
    setItem: vi.fn(() => Promise.resolve()),
  }
}

describe("the theme store", () => {
  it("starts with the default choice", () => {
    expect(createThemeStore(storage(null)).getSnapshot()).toEqual(
      DEFAULT_CHOICE,
    )
  })

  it("holds the saved choice once load() resolved, with no subscriber", async () => {
    const saved = { ...CHOSEN, mode: "ios" as const, darkTheme: "dark" }
    const store = createThemeStore(storage(serializeChoice(saved)))
    await store.load()
    expect(store.getSnapshot().mode).toBe("ios")
  })

  it("reads the storage once however often it is asked", async () => {
    const own = storage(null)
    const store = createThemeStore(own)
    await Promise.all([store.load(), store.load()])
    expect(own.getItem).toHaveBeenCalledTimes(1)
    expect(own.getItem).toHaveBeenCalledWith(THEME_KEY)
  })

  it("keeps the default when the storage can't be read", async () => {
    const own = {
      getItem: vi.fn(() => Promise.reject(new Error("no"))),
      setItem: vi.fn(() => Promise.resolve()),
    }
    const store = createThemeStore(own)
    await store.load()
    expect(store.getSnapshot()).toEqual(DEFAULT_CHOICE)
  })

  it("shows a change at once, saves it, and tells the listeners", () => {
    const own = storage(null)
    const store = createThemeStore(own)
    const listener = vi.fn()
    store.subscribe(listener)
    store.change({ mode: "theme" })
    expect(store.getSnapshot().mode).toBe("theme")
    expect(listener).toHaveBeenCalledTimes(1)
    expect(own.setItem).toHaveBeenCalledTimes(1)
  })

  it("brings the old choice back when saving fails", async () => {
    const own = {
      getItem: vi.fn(() => Promise.resolve(null)),
      setItem: vi.fn(() => Promise.reject(new Error("full"))),
    }
    const store = createThemeStore(own)
    store.change({ mode: "theme" })
    await Promise.resolve()
    await Promise.resolve()
    expect(store.getSnapshot()).toEqual(DEFAULT_CHOICE)
  })
})
