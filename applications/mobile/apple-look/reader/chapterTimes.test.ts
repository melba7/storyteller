// LOFI-FORK: the times beside the chapters in the reader's contents (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type ReadiumLink,
  type ReadiumManifest,
} from "@/modules/readium/src/Readium.types"

import { chapterTimes } from "./chapterTimes"

const text: ReadiumLink[] = [
  { href: "cover.xhtml", title: "Cover" },
  {
    href: "one.xhtml",
    title: "Part One",
    children: [
      { href: "one.xhtml#a", title: "The Harbour" },
      { href: "two.xhtml", title: "The Storm" },
    ],
  },
  { href: "three.xhtml", title: "After the Storm" },
]
const audio: Pick<ReadiumManifest, "readingOrder"> & { toc: ReadiumLink[] } = {
  readingOrder: [
    { href: "audio/1.mp4", type: "audio/mp4", duration: 600 },
    { href: "audio/2.mp4", type: "audio/mp4", duration: 3000 },
  ],
  toc: [
    {
      href: "audio/1.mp4#t=0",
      title: "Part One",
      children: [
        { href: "audio/1.mp4#t=0", title: "The Harbour" },
        { href: "audio/1.mp4#t=451.5", title: "The Storm" },
      ],
    },
    { href: "audio/2.mp4#t=200", title: "After the Storm" },
  ],
}
const said = (toc: ReadiumLink[], times: Map<ReadiumLink, string>) =>
  toc
    .flatMap((link) => [link, ...(link.children ?? [])])
    .map((link) => [link.title, times.get(link)])

describe("chapterTimes", () => {
  it("gives a chapter of the text the time it is read aloud, up to the next one", () => {
    expect(said(text, chapterTimes(text, audio))).toEqual([
      // Not read aloud, so the audio's contents leave it out.
      ["Cover", undefined],
      // It starts with its first chapter, as in the player's list.
      ["Part One", undefined],
      ["The Harbour", "7:31"],
      ["The Storm", "5:48"],
      ["After the Storm", "46:40"],
    ])
  })

  it("does the same for the audio's own contents", () => {
    expect(said(audio.toc, chapterTimes(audio.toc, audio))).toEqual([
      ["Part One", undefined],
      ["The Harbour", "7:31"],
      ["The Storm", "5:48"],
      ["After the Storm", "46:40"],
    ])
  })

  it("has no time for a book without sound", () => {
    expect(chapterTimes(text, null).size).toBe(0)
    expect(chapterTimes(text, { readingOrder: [] }).size).toBe(0)
  })
})
