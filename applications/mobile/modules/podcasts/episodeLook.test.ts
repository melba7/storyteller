// LOFI-FORK: the podcasts section's episode look rules (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  downloadPlace,
  playLabel,
  rowMeta,
  rowState,
  showMeta,
  splitNotes,
} from "./episodeLook"

const episode = (
  positionSeconds: number,
  durationSeconds: number | null,
  played = false,
) => ({ positionSeconds, durationSeconds, played })

describe("rowState", () => {
  it("is unplayed at the start", () => {
    expect(rowState(episode(0, 600))).toBe("unplayed")
  })
  it("is inProgress once the listener has moved on", () => {
    expect(rowState(episode(120, 600))).toBe("inProgress")
  })
  it("is played whenever the flag is set, even with a place kept", () => {
    expect(rowState(episode(0, 600, true))).toBe("played")
    expect(rowState(episode(590, 600, true))).toBe("played")
  })
})

describe("splitNotes", () => {
  const link = (url: string) => ({ type: "link", text: url, url })
  const text = (value: string) => ({ type: "text", text: value })

  it("returns one text part when there is no link", () => {
    expect(splitNotes("Just words.")).toEqual([text("Just words.")])
    expect(splitNotes("")).toEqual([])
  })
  it("finds http and https links", () => {
    expect(splitNotes("a http://x.com b https://y.org/p?q=1 c")).toEqual([
      text("a "),
      link("http://x.com"),
      text(" b "),
      link("https://y.org/p?q=1"),
      text(" c"),
    ])
  })
  it("leaves trailing punctuation out of the link", () => {
    expect(splitNotes("see https://x.com/a.")).toEqual([
      text("see "),
      link("https://x.com/a"),
      text("."),
    ])
    expect(splitNotes("https://x.com/a, https://x.com/b!?")).toEqual([
      link("https://x.com/a"),
      text(", "),
      link("https://x.com/b"),
      text("!?"),
    ])
  })
  it("leaves a closing parenthesis out when the link was in parentheses", () => {
    expect(splitNotes("(see https://x.com/a)")).toEqual([
      text("(see "),
      link("https://x.com/a"),
      text(")"),
    ])
    expect(splitNotes("(https://x.com/a).")).toEqual([
      text("("),
      link("https://x.com/a"),
      text(")."),
    ])
  })
  it("keeps a parenthesis that belongs to the address", () => {
    expect(splitNotes("https://en.wikipedia.org/wiki/Rust_(language)")).toEqual(
      [link("https://en.wikipedia.org/wiki/Rust_(language)")],
    )
  })
  it("ignores other schemes and bare schemes", () => {
    expect(splitNotes("ftp://x.com and https:// alone")).toEqual([
      text("ftp://x.com and https:// alone"),
    ])
  })
  it("reads a link with its own words, as the feed reader writes it", () => {
    expect(
      splitNotes(
        "Read [the story](https://x.com/a?b=1&c=2), [x.com](https://x.com).",
      ),
    ).toEqual([
      text("Read "),
      { type: "link", text: "the story", url: "https://x.com/a?b=1&c=2" },
      text(", "),
      { type: "link", text: "x.com", url: "https://x.com" },
      text("."),
    ])
  })
  it("reads words with brackets of their own", () => {
    expect(splitNotes("[[1] A story [new]](https://x.com/1) [2]")).toEqual([
      { type: "link", text: "[1] A story [new]", url: "https://x.com/1" },
      text(" [2]"),
    ])
  })
  it("leaves brackets that are no link alone", () => {
    expect(splitNotes("[1] (no) [a](b) [c]")).toEqual([
      text("[1] (no) [a](b) [c]"),
    ])
  })
  it("keeps line breaks in the text parts", () => {
    expect(splitNotes("a\nhttps://x.com\nb")).toEqual([
      text("a\n"),
      link("https://x.com"),
      text("\nb"),
    ])
  })
})

describe("rowMeta", () => {
  const base = { state: "unplayed" as const, length: "45m", queued: "" }

  it("is just the length for a plain episode", () => {
    const meta = rowMeta(base)
    expect(meta).toEqual({
      glyph: "none",
      fraction: null,
      length: "45m",
      queued: false,
      spoken: ["45m"],
    })
  })

  it("says Downloaded, with a check glyph", () => {
    const meta = rowMeta({
      ...base,
      download: { episodeId: "e", state: "downloaded", updatedAt: 0 },
    })
    expect(meta.glyph).toBe("downloaded")
    expect(meta.spoken).toEqual(["Downloaded", "45m"])
  })

  it("says Downloading with the percent, and gives the ring's fraction", () => {
    const meta = rowMeta({
      ...base,
      download: {
        episodeId: "e",
        state: "downloading",
        bytes: 400,
        updatedAt: 0,
        expected: 1000,
      },
    })
    expect(meta.glyph).toBe("downloading")
    expect(meta.fraction).toBeCloseTo(0.4)
    expect(meta.spoken[0]).toBe("Downloading, 40%")
  })

  it("says Downloading without a percent when the size is unknown", () => {
    const meta = rowMeta({
      ...base,
      download: { episodeId: "e", state: "downloading", updatedAt: 0 },
    })
    expect(meta.fraction).toBeNull()
    expect(meta.spoken[0]).toBe("Downloading")
  })

  it("says Waiting to download for a queued download", () => {
    const meta = rowMeta({
      ...base,
      download: { episodeId: "e", state: "queued", updatedAt: 0 },
    })
    expect(meta.glyph).toBe("downloading")
    expect(meta.spoken[0]).toBe("Waiting to download")
  })

  it("flags a failed download", () => {
    const meta = rowMeta({
      ...base,
      download: { episodeId: "e", state: "failed", updatedAt: 0 },
    })
    expect(meta.glyph).toBe("failed")
    expect(meta.spoken[0]).toBe("Download failed")
  })

  it("shows a check and says Played for a played episode", () => {
    const meta = rowMeta({ ...base, state: "played", length: "Played" })
    expect(meta.glyph).toBe("played")
    expect(meta.spoken).toEqual(["Played"])
  })

  it("lets a download glyph win over the played check but keeps the word", () => {
    const meta = rowMeta({
      state: "played",
      length: "Played",
      queued: "",
      download: { episodeId: "e", state: "downloaded", updatedAt: 0 },
    })
    expect(meta.glyph).toBe("downloaded")
    expect(meta.spoken).toEqual(["Downloaded", "Played"])
  })

  it("gives the time left, then Up Next in the visible line and in the words", () => {
    const meta = rowMeta({
      state: "inProgress",
      length: "12m left",
      queued: "Up Next, number 2",
    })
    expect(meta.length).toBe("12m left")
    expect(meta.queued).toBe(true)
    expect(meta.spoken).toEqual(["12m left", "Up Next, number 2"])
  })

  it("has no words for an episode of unknown length", () => {
    expect(rowMeta({ ...base, length: "" }).spoken).toEqual([])
  })
})

describe("downloadPlace", () => {
  it("is a button until the episode is on the phone, then only the sign", () => {
    expect(downloadPlace("a", undefined)).toBe("button")
    expect(downloadPlace("a", "queued")).toBe("button")
    expect(downloadPlace("a", "downloading")).toBe("button")
    expect(downloadPlace("a", "failed")).toBe("button")
    expect(downloadPlace("a", "downloaded")).toBe("sign")
  })
  it("is empty for a preview episode and an added file", () => {
    expect(downloadPlace("preview:a", undefined)).toBeNull()
    expect(downloadPlace("file-a", undefined)).toBeNull()
    expect(downloadPlace("file-a", "downloaded")).toBeNull()
  })
})

describe("showMeta", () => {
  it("joins the first top-level category and the episode count", () => {
    expect(showMeta(["Comedy › Improv", "Comedy"], 214)).toBe(
      "Comedy · 214 episodes",
    )
  })
  it("says 1 episode for one", () => {
    expect(showMeta(["News"], 1)).toBe("News · 1 episode")
  })
  it("leaves out what it doesn't know", () => {
    expect(showMeta([], 3)).toBe("3 episodes")
    expect(showMeta(["Arts"], null)).toBe("Arts")
    expect(showMeta([], null)).toBe("")
  })
  it("falls back to a sub-category when that's all there is", () => {
    expect(showMeta(["Arts › Books"], null)).toBe("Arts › Books")
  })
})

describe("playLabel", () => {
  it("says Play for an episode not started, or played", () => {
    expect(playLabel(episode(0, 600), false)).toBe("Play")
    expect(playLabel(episode(300, 600, true), false)).toBe("Play")
  })
  it("says Resume with the time left for one in progress", () => {
    expect(playLabel(episode(1920, 3840), false)).toBe("Resume · 32m left")
  })
  it("says Resume alone when the length is unknown", () => {
    expect(playLabel(episode(120, null), false)).toBe("Resume")
  })
  it("says Pause while it plays", () => {
    expect(playLabel(episode(1920, 3840), true)).toBe("Pause")
  })
})
