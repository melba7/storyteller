import { describe, expect, it } from "vitest"

import {
  folderPodcastsFooter,
  parseChoice,
  usesFolderPodcasts,
} from "./folderShare"

describe("whose podcasts the linked folder holds", () => {
  it("uses the folder's podcasts when it is this person's own", () => {
    expect(usesFolderPodcasts("mine", "auto")).toBe(true)
    expect(usesFolderPodcasts("notLinked", "auto")).toBe(true)
  })

  it("keeps a folder shared by someone else's podcasts theirs", () => {
    expect(usesFolderPodcasts("someoneElse", "auto")).toBe(false)
  })

  it("lets the listener's own choice win", () => {
    expect(usesFolderPodcasts("someoneElse", "on")).toBe(true)
    expect(usesFolderPodcasts("mine", "off")).toBe(false)
  })

  it("reads a stored choice, and anything else as automatic", () => {
    expect(parseChoice("on")).toBe("on")
    expect(parseChoice("off")).toBe("off")
    expect(parseChoice(null)).toBe("auto")
    expect(parseChoice("yes")).toBe("auto")
  })

  it("tells a shared folder apart under the switch", () => {
    expect(folderPodcastsFooter("someoneElse", false)).toMatch(/own/)
    expect(folderPodcastsFooter("mine", true)).toMatch(/through your Mac/)
  })
})
