// LOFI-FORK: the reading themes' colours and the look of the app's window (see FORK.md). The phone,
// or the setting, can change between light and dark at any time, so both of the reader's themes must
// have their colours, and the app around it keeps its own.
import { configureStore } from "@reduxjs/toolkit"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { defaultPreferences } from "@/database/preferencesTypes"
import { openBooksDatabase } from "@/lofi/testing/booksDatabase"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    db: null as unknown,
    /** What the app asked iOS to draw its window in. */
    window: "",
    /** What was painted over the themes of the CSS files. */
    colors: {} as Record<string, Record<string, string>>,
    /** The choice under Appearance, as it is kept. */
    appearance: null as string | null,
  }
})

vi.mock("uniwind", () => ({
  Uniwind: {
    setTheme(theme: string) {
      phone.window = theme
    },
    updateCSSVariables(theme: string, colors: Record<string, string>) {
      phone.colors[theme] = { ...phone.colors[theme], ...colors }
    },
  },
}))
vi.mock("@/database/db", () => ({
  get db() {
    return phone.db
  },
  rawDb: {},
}))
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }))
vi.mock("@sentry/react-native", () => ({ captureException() {} }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: (key: string) =>
      Promise.resolve(key === "podcasts.theme" ? phone.appearance : null),
    setItem: () => Promise.resolve(),
  },
}))
vi.mock("expo", () => ({ requireNativeModule: () => ({}) }))
vi.mock("expo-crypto", () => ({}))
vi.mock("expo-file-system", () => ({}))
vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///docs/",
}))
vi.mock("expo-image", () => ({ Image: {} }))
vi.mock("expo-secure-store", () => ({}))
vi.mock("@/legacy/persistence/books", () => ({
  readBookIds: () => Promise.resolve([]),
}))
vi.mock("@/legacy/persistence/files", () => ({}))
vi.mock("@/legacy/persistence/preferences", () => ({
  readGlobalPreferences: () => Promise.resolve(defaultPreferences),
}))
vi.mock("@/logger", () => ({
  logger: { debug() {}, error() {}, info() {}, trace() {} },
}))
vi.mock("@/modules/readium", () => ({ Storyteller: {} }))
vi.mock("@/store/persistence/fonts", () => ({
  listCustomFontUrls: () => Promise.resolve([]),
  parseCustomFont: () => null,
}))
vi.mock("@/uuid", () => ({ randomUUID: () => crypto.randomUUID() }))

const { migrations } = await import("@/migrations/migrations")

/** Starts the app and waits for its settings. */
async function start(appearance: object | null = null) {
  vi.resetModules()
  phone.window = ""
  phone.colors = {}
  phone.appearance = appearance && JSON.stringify(appearance)
  const { listenerMiddleware } =
    await import("@/store/listeners/listenerMiddleware")
  const { localApi } = await import("@/store/localApi")
  await import("@/store/listeners/themeListener")
  const { themeStore } = await import("@/modules/podcasts/themeInstance")
  const store = configureStore({
    reducer: { [localApi.reducerPath]: localApi.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false,
        immutableCheck: false,
      }).concat([listenerMiddleware.middleware, localApi.middleware]),
  })
  await store
    .dispatch(localApi.endpoints.getGlobalPreferences.initiate())
    .unwrap()
  await vi.waitFor(() => {
    expect(phone.window).not.toBe("")
  })
  const choose = (name: "darkMode" | "darkTheme", value: boolean | string) =>
    store
      .dispatch(
        localApi.endpoints.updateGlobalPreference.initiate({ name, value }),
      )
      .unwrap()
  return { choose, themeStore }
}

const paper = (theme: "reader-light" | "reader-dark") =>
  phone.colors[theme]?.["--color-background"]
const themes = Object.fromEntries(
  defaultPreferences.colorThemes.map(({ name, background }) => [
    name,
    background.toLowerCase(),
  ]),
)

beforeEach(async () => {
  phone.db = await openBooksDatabase(migrations as never)
})

describe("the reader's colours", () => {
  it("are there for light and for dark from the start, so the phone can turn dark while one reads", async () => {
    await start()
    expect(paper("reader-light")).toBe(themes["Day"])
    expect(paper("reader-dark")).toBe(themes["Night"])
  })

  it("follow a theme chosen for the look that is not on screen", async () => {
    const { choose } = await start()
    // Any theme does for this, and "Sepia" is there from the start.
    await choose("darkTheme", "Sepia")
    expect(paper("reader-dark")).toBe(themes["Sepia"])
  })

  it("do not reach the app around it, which stays black or white", async () => {
    const { choose } = await start()
    await choose("darkMode", true)
    await choose("darkTheme", "Sepia")
    expect(Object.keys(phone.colors).sort()).toEqual([
      "reader-dark",
      "reader-light",
    ])
  })
})

describe("the app's window", () => {
  it("is as the phone is, until the settings say otherwise", async () => {
    const { choose } = await start()
    expect(phone.window).toBe("system")
    await choose("darkMode", true)
    expect(phone.window).toBe("dark")
    await choose("darkMode", false)
    expect(phone.window).toBe("light")
  })

  it("has the look of the theme chosen under Appearance", async () => {
    const { choose, themeStore } = await start({
      mode: "theme",
      theme: "pod-paper",
    })
    await choose("darkMode", true)
    expect(phone.window).toBe("light")
    themeStore.change({ theme: "pod-midnight" })
    expect(phone.window).toBe("dark")
  })
})
