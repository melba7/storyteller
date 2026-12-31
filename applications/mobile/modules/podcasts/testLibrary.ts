// LOFI-FORK: the podcasts section's tests (see FORK.md).
//
// A phone whose `podcasts.db` is Node's own SQLite, so that a test can run the app's real reads and
// writes (db.ts and the files beside it). Only tests load this file, with `vi.hoisted`, because it
// has to come before anything of the app.
import type { DatabaseSync } from "node:sqlite"

import { vi } from "vitest"

import { openTestDatabase } from "./testDatabase"

type Value = string | number | null

const phone = vi.hoisted(() => {
  Object.assign(globalThis, { __DEV__: false })
  return {
    db: null as unknown,
    /** Every statement the app has sent, in order. */
    asked: [] as string[],
    /** What the app keeps in AsyncStorage. */
    kept: new Map<string, string>(),
  }
})

const file = vi.hoisted(() => {
  const all = (sql: string, values: Value[]) => {
    phone.asked.push(sql)
    const rows = (phone.db as DatabaseSync).prepare(sql).all(...values)
    return Promise.resolve({ rows })
  }
  return {
    execute: (sql: string, values: Value[] = []) => all(sql, values),
    transaction: async (run: (tx: object) => Promise<void>) => {
      const db = phone.db as DatabaseSync
      db.exec("BEGIN")
      try {
        await run({ execute: all })
        db.exec("COMMIT")
      } catch (cause) {
        db.exec("ROLLBACK")
        throw cause
      }
    },
  }
})

vi.mock("@op-engineering/op-sqlite", () => ({
  ANDROID_DATABASE_PATH: "",
  IOS_DOCUMENT_PATH: "",
  open: () => file,
}))
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }))
vi.mock("expo-modules-core", () => ({
  requireOptionalNativeModule: () => null,
}))
vi.mock("expo-crypto", () => ({ randomUUID: () => crypto.randomUUID() }))
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: (key: string) => Promise.resolve(phone.kept.get(key) ?? null),
    setItem: (key: string, value: string) => {
      phone.kept.set(key, value)
      return Promise.resolve()
    },
  },
}))

export const { asked, kept } = phone

/** A new, empty library. The app's own file is this one from then on. */
export function openLibrary(): DatabaseSync {
  const db = openTestDatabase()
  phone.db = db
  asked.length = 0
  kept.clear()
  return db
}
