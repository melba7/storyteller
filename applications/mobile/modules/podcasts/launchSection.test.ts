// LOFI-FORK: the podcasts section's launch rule tests (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

const gone = vi.hoisted(() => [] as unknown[])
vi.mock("@/lofi/continueListening", () => ({
  continueListening: (what: unknown) => gone.push(what),
}))

import { redirectSystemPath } from "@/app/+native-intent"

import {
  LAUNCH_HREF,
  claimLaunch,
  launchPath,
  launchToContinue,
  opensOnPodcasts,
  resetLaunch,
  takeContinue,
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

describe("a start from the Home Screen widget", () => {
  beforeEach(resetLaunch)

  it("begins on the page under the player, which then opens it", () => {
    const book = { book: "a-1", format: "readaloud" } as const
    expect(launchToContinue(book)).toBe("/")
    expect(takeContinue("podcasts")).toBeNull()
    expect(takeContinue("books")).toEqual(book)
    expect(launchToContinue({ episode: "7" })).toBe(NEW_HREF)
    expect(takeContinue("books")).toBeNull()
    expect(takeContinue("podcasts")).toEqual({ episode: "7" })
  })

  it("is gone on to once, so coming back to the page does not play again", () => {
    launchToContinue({ episode: "7" })
    takeContinue("podcasts")
    expect(takeContinue("podcasts")).toBeNull()
  })

  it("claims the launch: a book's start is not sent on to Podcasts", () => {
    launchToContinue({ book: "a-1", format: "audiobook" })
    expect(claimLaunch()).toBe(false)
  })
})

describe("a link from the widget, as the router asks about it", () => {
  const link = "storyteller://continue?episode=7"
  beforeEach(() => {
    resetLaunch()
    gone.length = 0
  })

  it("picks the first page of a start", () => {
    expect(redirectSystemPath({ path: link, initial: true })).toBe(NEW_HREF)
    expect(takeContinue("podcasts")).toEqual({ episode: "7" })
  })

  it("is gone on to at once while the app is open, and the router skips it", async () => {
    expect(redirectSystemPath({ path: link, initial: false })).toBe("")
    await vi.waitFor(() => {
      expect(gone).toEqual([{ episode: "7" }])
    })
  })

  it("leaves every other link to the rules above", () => {
    const other = "storyteller:///listen/abc"
    expect(redirectSystemPath({ path: other, initial: true })).toBe(other)
    expect(redirectSystemPath({ path: other, initial: false })).toBe(other)
  })
})
