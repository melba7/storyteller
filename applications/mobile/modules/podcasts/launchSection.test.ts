// LOFI-FORK: the podcasts section's launch rule tests (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import {
  LAUNCH_HREF,
  claimLaunch,
  launchPath,
  opensOnPodcasts,
  resetLaunch,
} from "./launchSection"
import { NEW_HREF } from "./routes"

describe("opensOnPodcasts", () => {
  it("is true for a plain open", () => {
    for (const url of [null, "", "/", "storyteller://", "storyteller:///"]) {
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

describe("LAUNCH_HREF", () => {
  it("is the New tab", () => {
    expect(LAUNCH_HREF).toBe(NEW_HREF)
  })
})

describe("launchPath", () => {
  beforeEach(resetLaunch)

  it("starts a plain open on the New tab and claims the launch", () => {
    expect(launchPath("storyteller:///", true)).toBe(NEW_HREF)
    // The Books screen's own redirect then has nothing left to do.
    expect(claimLaunch()).toBe(false)
  })

  it("starts an app with no link scheme on the New tab too", () => {
    expect(launchPath("/", true)).toBe(NEW_HREF)
  })

  it("leaves a link and a notification where they point", () => {
    for (const path of [
      "storyteller:///notification.click",
      "storyteller:///listen/abc",
    ]) {
      expect(launchPath(path, true)).toBe(path)
      expect(launchPath(path, false)).toBe(path)
    }
    // Nothing was claimed, so the rules stay as they were for such an open.
    expect(claimLaunch()).toBe(true)
  })

  it("keeps a shared file out of the router: Books home first, nothing when warm", () => {
    // The book is imported by the Books side; a path to the file matches no route and would
    // show "Unmatched Route". An empty answer makes the router skip the link.
    for (const path of [
      "file:///var/mobile/Inbox/Book.epub",
      "FILE:///x.epub",
      "content://media/1",
    ]) {
      expect(launchPath(path, true)).toBe("/")
      expect(launchPath(path, false)).toBe("")
    }
    // The launch is not claimed, so Books home stays where the open lands.
    expect(claimLaunch()).toBe(true)
  })

  it("leaves a link that arrives while the app is open alone", () => {
    expect(launchPath("storyteller:///", false)).toBe("storyteller:///")
    expect(claimLaunch()).toBe(true)
  })

  it("gives the same answer when the router asks twice", () => {
    expect(launchPath("storyteller:///", true)).toBe(NEW_HREF)
    expect(launchPath("storyteller:///", true)).toBe(NEW_HREF)
  })
})
