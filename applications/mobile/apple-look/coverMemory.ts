// LOFI-FORK: the main colours of covers, kept from one start of the app to the next (see FORK.md).
//
// A small file of its own. Nothing is lost when it goes: a colour that is missing is measured again.
import { type MainColor } from "./coverPalette"

export interface Storage {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
}

const FILE = "covers.mainColors.v1"
/** So many covers are remembered. The ones that were measured longest ago go first. */
export const MOST_COVERS = 400
/** Many covers are measured one after another, and written together. */
const WRITE_AFTER = 1500

const isColor = (value: unknown): value is MainColor =>
  Array.isArray(value) &&
  (value.length === 3 || value.length === 4) &&
  value.every(Number.isFinite)

/** The saved covers with their colours. A file that can't be read is an empty one. */
export function parseCovers(saved: string | null): [string, MainColor][] {
  try {
    const list: unknown = JSON.parse(saved ?? "[]")
    if (!Array.isArray(list)) return []
    return list.filter(
      (entry): entry is [string, MainColor] =>
        Array.isArray(entry) &&
        typeof entry[0] === "string" &&
        isColor(entry[1]),
    )
  } catch {
    return []
  }
}

export function createCoverMemory(storage: Storage) {
  const colors = new Map<string, MainColor>()
  const listeners = new Set<() => void>()
  let loading: Promise<void> | null = null
  let writing: ReturnType<typeof setTimeout> | null = null

  const tell = () => {
    for (const listener of listeners) listener()
  }

  async function write() {
    writing = null
    try {
      await loading
      await storage.setItem(FILE, JSON.stringify([...colors]))
    } catch (cause) {
      console.warn("Couldn't keep the covers' colours", cause)
    }
  }

  return {
    /** Reads the file, once. What was measured meanwhile wins over what it says. */
    load(): Promise<void> {
      loading ??= storage.getItem(FILE).then(
        (saved) => {
          const newer = [...colors]
          colors.clear()
          for (const [cover, color] of [...parseCovers(saved), ...newer])
            colors.set(cover, color)
          tell()
        },
        (cause: unknown) =>
          console.warn("Couldn't read the covers' colours", cause),
      )
      return loading
    },

    get: (cover: string): MainColor | undefined => colors.get(cover),

    put(cover: string, color: MainColor) {
      const short = color.map((part) => Math.round((part ?? 0) * 1000) / 1000)
      colors.delete(cover)
      colors.set(cover, short as unknown as MainColor)
      for (const oldest of colors.keys()) {
        if (colors.size <= MOST_COVERS) break
        colors.delete(oldest)
      }
      tell()
      writing ??= setTimeout(() => void write(), WRITE_AFTER)
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
