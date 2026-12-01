// LOFI-FORK: the podcasts section's launch rule tests (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import { claimLaunch, opensOnPodcasts, resetLaunch } from "./launchSection"

describe("opensOnPodcasts", () => {
  it("is true for a plain open", () => {
    for (const url of [null, "", "storyteller://", "storyteller:///"]) {
      expect(opensOnPodcasts(url)).toBe(true)
    }
  })

  it("is false when the open names a place or carries data", () => {
    for (const url of [
      "storyteller:///notification.click",
      "storyteller:///listen/abc",
      "storyteller://settings?token=x",
      "content://media/1",
      "file:///x.epub",
    ]) {
      expect(opensOnPodcasts(url)).toBe(false)
    }
  })
})

describe("claimLaunch", () => {
  beforeEach(resetLaunch)

  it("is true once, then false", () => {
    expect(claimLaunch()).toBe(true)
    expect(claimLaunch()).toBe(false)
    resetLaunch()
    expect(claimLaunch()).toBe(true)
  })
})
