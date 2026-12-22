// LOFI-FORK: the app's colours in light and dark (see FORK.md). The phone, or the setting, can
// change between the two at any time, so both must have the colours of the themes chosen for them.
import { configureStore } from "@reduxjs/toolkit"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { defaultPreferences } from "@/database/preferencesTypes"
import { openBooksDatabase } from "@/lofi/testing/booksDatabase"

type Look = "light" | "dark"

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false, window: globalThis })
  return {
    db: null as unknown,
    look: "light" as "light" | "dark",
    colors: { light: {}, dark: {} } as Record<Look, Record<string, string>>,
  }
})

vi.mock("uniwind", () => ({
  Uniwind: {
    get currentTheme() {
      return phone.look
    },
    // The phone itself is in light mode here.
    setTheme(theme: string) {
      phone.look = theme === "dark" ? "dark" : "light"
    },
    updateCSSVariables(look: Look, colors: Record<string, string>) {
      Object.assign(phone.colors[look], colors)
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
  default: { getItem: () => Promise.resolve(null) },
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
async function start() {
  vi.resetModules()
  phone.look = "light"
  phone.colors = { light: {}, dark: {} }
  const { listenerMiddleware } =
    await import("@/store/listeners/listenerMiddleware")
  const { localApi } = await import("@/store/localApi")
  await import("@/store/listeners/themeListener")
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
    expect(phone.colors[phone.look]).toHaveProperty("--color-background")
  })
  return (name: "darkMode" | "darkTheme", value: boolean | string) =>
    store
      .dispatch(
        localApi.endpoints.updateGlobalPreference.initiate({ name, value }),
      )
      .unwrap()
}

const page = () => phone.colors[phone.look]["--color-background"]
const themes = Object.fromEntries(
  defaultPreferences.colorThemes.map(({ name, background }) => [
    name,
    background,
  ]),
)

beforeEach(async () => {
  phone.db = await openBooksDatabase(migrations as never)
})

describe("the app's colours", () => {
  it("are the dark theme's when the phone turns dark while the app runs", async () => {
    await start()
    expect(page()).toBe(themes["Day"])
    phone.look = "dark"
    expect(page()).toBe(themes["Night"])
  })

  it("are the dark theme's when dark mode is chosen in the settings", async () => {
    const choose = await start()
    await choose("darkMode", true)
    expect(page()).toBe(themes["Night"])
  })

  it("follow a theme chosen for the look that is not on screen", async () => {
    const choose = await start()
    // Any theme does for this, and "Sepia" is there from the start.
    await choose("darkTheme", "Sepia")
    await choose("darkMode", true)
    expect(page()).toBe(themes["Sepia"])
  })

  it("let a card stand out from the page in dark mode", async () => {
    const choose = await start()
    await choose("darkMode", true)
    expect(phone.colors.dark["--color-card"]).not.toBe(page())
  })
})
