// LOFI-FORK: tests for the Home Screen widget's link (see FORK.md).
import { describe, expect, it } from "vitest"

import { type Continue, continueLink, readContinueLink } from "./continueLink"

describe("the widget's link", () => {
  it("names the book and its format, or the episode, and reads back the same", () => {
    const all: Continue[] = [
      { book: "6f1c-22", format: "readaloud" },
      { book: "6f1c-22", format: "audiobook" },
      // An episode's id is the feed's own text: it may hold anything.
      { episode: "https://pod.example/ep?id=4&x=a b#1" },
    ]
    for (const what of all) {
      expect(readContinueLink(continueLink(what))).toEqual(what)
    }
  })

  it("is read from what the router passes on", () => {
    for (const link of [
      "storyteller://continue?episode=7",
      "storyteller:///continue?episode=7",
      "io.github.melba7.storytellerlofi://continue?episode=7",
      "/continue?episode=7",
    ]) {
      expect(readContinueLink(link)).toEqual({ episode: "7" })
    }
  })

  it("is nothing for another link, or one that names nothing", () => {
    for (const link of [
      "",
      "/",
      "storyteller://settings?token=continue",
      "storyteller:///listen/abc?format=readaloud",
      "storyteller://continue",
      "storyteller://continue?",
      "storyteller://continue?book=",
      "file:///continue?book=1",
    ]) {
      expect(readContinueLink(link)).toBeNull()
    }
  })
})
