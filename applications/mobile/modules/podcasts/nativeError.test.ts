// LOFI-FORK: the podcasts section's error messages (see FORK.md).
import { describe, expect, it } from "vitest"

import { readableError } from "./nativeError"

describe("readableError", () => {
  it("takes the cause out of the module's wrapper text", () => {
    const error = new Error(
      "Call to function 'Podcasts.fetchFeed' has been rejected.\n→ Caused by: This link isn't a podcast feed.",
    )
    expect(readableError(error)).toBe("This link isn’t a podcast feed.")
  })

  it("keeps a plain message", () => {
    expect(readableError(new Error("Podcasts need the iOS app."))).toBe(
      "Podcasts need the iOS app.",
    )
    expect(readableError("odd")).toBe("odd")
  })

  it("has something to say for an empty message", () => {
    expect(readableError(new Error(""))).toBe("Something went wrong.")
  })

  it("puts iOS's and the network's own words into plain ones", () => {
    const wrapped = (text: string) =>
      new Error(
        `Call to function 'Podcasts.fetchFeed' has been rejected.\n→ Caused by: ${text}`,
      )
    expect(readableError(wrapped("cannot decode raw data"))).toBe(
      "The podcast’s server sent something that can’t be read. Try again later.",
    )
    expect(
      readableError(wrapped("The Internet connection appears to be offline.")),
    ).toBe("No internet connection. Try again when you’re online.")
    expect(readableError(new TypeError("Network request failed"))).toBe(
      "No internet connection. Try again when you’re online.",
    )
    expect(readableError(wrapped("The request timed out."))).toBe(
      "The server took too long to answer. Try again later.",
    )
    expect(
      readableError(
        wrapped("A server with the specified hostname could not be found."),
      ),
    ).toBe("The server can’t be reached right now.")
  })

  it("says what a server's number means, and what one can do", () => {
    const podcasts = (status: number) =>
      readableError(
        new Error(
          `Call to function 'Podcasts.fetchFeed' has been rejected.\n→ Caused by: The podcast's server answered with status ${status}.`,
        ),
      )
    expect(podcasts(404)).toBe(
      "This show’s feed has moved or ended, so try searching for its name.",
    )
    expect(podcasts(410)).toBe(podcasts(404))
    expect(podcasts(403)).toBe(
      "This feed is private, and its server doesn’t let the app in.",
    )
    expect(podcasts(503)).toBe(
      "The podcast’s server has a problem right now, so try again later.",
    )
    for (const part of ["podcast directory", "charts"])
      expect(
        readableError(new Error(`Apple's ${part} answered with status 503.`)),
      ).toBe(
        "Apple’s podcast directory has a problem right now, so try again later.",
      )
  })
})
