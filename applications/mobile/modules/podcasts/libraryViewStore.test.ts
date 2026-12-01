// LOFI-FORK: the podcasts section's library layout (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import { DEFAULT_VIEW, serializeLibraryView } from "./libraryView"
import {
  LIBRARY_VIEW_KEY,
  forgetLibraryView,
  readLibraryView,
  rememberLibraryView,
  savedLibraryView,
  warmLibraryView,
} from "./libraryViewStore"

beforeEach(() => forgetLibraryView())

const CHOSEN = { ...DEFAULT_VIEW, layout: "list" as const }
const storage = (value: string | null) => ({
  getItem: (key: string) =>
    key === LIBRARY_VIEW_KEY ? Promise.resolve(value) : Promise.resolve(null),
})

describe("the library layout read at the start", () => {
  it("is not there before the start read it", () => {
    expect(savedLibraryView()).toBeNull()
  })

  it("keeps the saved layout for the page's first frame", async () => {
    await warmLibraryView(storage(serializeLibraryView(CHOSEN)))
    expect(savedLibraryView()).toEqual(CHOSEN)
  })

  it("keeps a layout chosen while the read was running", async () => {
    const reading = warmLibraryView(storage(serializeLibraryView(CHOSEN)))
    rememberLibraryView({ ...DEFAULT_VIEW, layout: "small" })
    await reading
    expect(savedLibraryView()?.layout).toBe("small")
  })

  it("reads the default when the storage can't be read", async () => {
    const broken = { getItem: () => Promise.reject(new Error("no")) }
    expect(await readLibraryView(broken)).toEqual(DEFAULT_VIEW)
  })
})
