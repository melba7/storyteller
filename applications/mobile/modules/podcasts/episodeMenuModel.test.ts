// LOFI-FORK: the podcasts section's episode menu rules (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type MenuFacts,
  downloadIcon,
  menuLayout,
  queuedLine,
  showMenuLayout,
  undoDownloads,
} from "./episodeMenuModel"
import { rowActions } from "./rowSwipe"

const facts: MenuFacts = {
  starred: false,
  played: false,
  archived: false,
  queued: false,
  preview: false,
  transcript: true,
  download: {
    title: "Download",
    destructive: false,
    icon: "arrow.down.circle",
  },
}
const titles = (items: { title: string }[]) => items.map((item) => item.title)
const everything = (layout: {
  top: { title: string }[]
  groups: { title: string }[][]
}) => titles([...layout.top, ...layout.groups.flat()])
/** The group that has the pages an episode leads to. */
const pages = (these: MenuFacts) =>
  titles(
    menuLayout(these).groups.find((group) =>
      group.some((item) => ["episode", "show"].includes(item.id)),
    ) ?? [],
  )

describe("menuLayout", () => {
  it("starts with what the row's swipes do, in every list", () => {
    const removeDownload = {
      title: "Remove Download",
      destructive: true,
      icon: "trash",
    }
    for (const row of [
      facts,
      { ...facts, played: true },
      { ...facts, preview: true, download: null },
      { ...facts, upNext: true, queued: true },
      { ...facts, upNext: true, queued: true, download: removeDownload },
      { ...facts, upNext: true, queued: true, download: null },
      { ...facts, playlist: true },
      { ...facts, playlist: true, preview: true },
    ]) {
      const layout = menuLayout(row)
      const swipes = rowActions(layout)
      expect(titles(swipes)).toEqual(titles(layout.top))
      // One to each side at most, and the one to the right comes first.
      expect(["right", "left", "right,left"]).toContain(
        swipes.map((item) => item.side).join(","),
      )
    }
  })

  it("has one order for an episode in the library", () => {
    const layout = menuLayout(facts)
    expect(titles(layout.top)).toEqual(["Play Next", "Mark as Played"])
    expect(layout.groups.map(titles)).toEqual([
      ["Play Last"],
      ["Save", "Add to Playlist", "Share"],
      ["Go to Episode", "Go to Show", "View Transcript"],
      ["Archive"],
      ["Download"],
    ])
  })

  it("begins with Download and Remove in Up Next, and offers each entry once", () => {
    const layout = menuLayout({ ...facts, queued: true, upNext: true })
    expect(titles(layout.top)).toEqual(["Download", "Remove from Up Next"])
    expect(titles(layout.groups[0]!)).toEqual([
      "Play Now",
      "Play Next",
      "Play Last",
      "Mark as Played",
    ])
    const all = everything(layout)
    expect(new Set(all).size).toBe(all.length)
  })

  it("begins with Play Next and Remove in a playlist, and offers each entry once", () => {
    const layout = menuLayout({ ...facts, playlist: true })
    expect(titles(layout.top)).toEqual(["Play Next", "Remove from Playlist"])
    expect(titles(layout.groups[0]!)).toEqual([
      "Play Now",
      "Play Last",
      "Mark as Played",
    ])
    const all = everything(layout)
    expect(new Set(all).size).toBe(all.length)
  })

  it("does not offer to queue the episode that the player has", () => {
    const layout = menuLayout({ ...facts, inPlayer: true })
    expect(titles(layout.top)).toEqual(["Save", "Mark as Played"])
    expect(rowActions(layout).map(({ side }) => side)).toEqual([
      "right",
      "left",
    ])
    const all = everything(layout)
    expect(all).not.toContain("Play Next")
    expect(all).not.toContain("Play Last")
    expect(new Set(all).size).toBe(all.length)
  })

  it("does not start with Play Next either when the library does not have that episode", () => {
    const layout = menuLayout({ ...facts, preview: true, inPlayer: true })
    expect(titles(layout.top)).toEqual(["Add to Playlist"])
    const all = everything(layout)
    expect(all).not.toContain("Play Next")
    expect(all).not.toContain("Play Last")
    expect(new Set(all).size).toBe(all.length)
  })

  it("leaves out View Transcript unless the player has the episode", () => {
    expect(pages({ ...facts, transcript: false })).toEqual([
      "Go to Episode",
      "Go to Show",
    ])
    const { transcript: _omitted, ...without } = facts
    expect(everything(menuLayout(without))).not.toContain("View Transcript")
  })

  it("leaves out the page you are already on", () => {
    expect(pages({ ...facts, here: { episode: true } })).toEqual([
      "Go to Show",
      "View Transcript",
    ])
    expect(pages({ ...facts, here: { show: true } })).toEqual([
      "Go to Episode",
      "View Transcript",
    ])
  })

  it("flips the words of Save, played and Archive", () => {
    const all = everything(
      menuLayout({ ...facts, starred: true, played: true, archived: true }),
    )
    expect(all).toContain("Unsave")
    expect(all).toContain("Mark as Unplayed")
    expect(all).toContain("Unarchive")
  })

  it("adds Remove from Up Next for a queued episode, in red", () => {
    const items = menuLayout({ ...facts, queued: true }).groups[0]!
    expect(titles(items)).toEqual(["Play Last", "Remove from Up Next"])
    expect(items[1]?.destructive).toBe(true)
  })

  it("puts a destructive Remove Download last", () => {
    const layout = menuLayout({
      ...facts,
      download: { title: "Remove Download", destructive: true, icon: "trash" },
    })
    const last = layout.groups[layout.groups.length - 1]!
    expect(last).toEqual([
      {
        id: "download",
        title: "Remove Download",
        icon: "trash",
        destructive: true,
      },
    ])
  })

  it("keeps an added file's actions after Archive", () => {
    const layout = menuLayout({
      ...facts,
      extra: [
        { id: "rename", title: "Rename", icon: "pencil" },
        {
          id: "delete-file",
          title: "Delete File",
          icon: "trash",
          destructive: true,
        },
      ],
    })
    expect(layout.groups.map(titles)).toContainEqual([
      "Archive",
      "Rename",
      "Delete File",
    ])
  })

  it("has no library actions for a preview episode and no empty group", () => {
    const layout = menuLayout({ ...facts, preview: true, download: null })
    expect(titles(layout.top)).toEqual(["Play Next"])
    expect(layout.groups.map(titles)).toEqual([
      ["Play Last"],
      ["Add to Playlist", "Share"],
    ])
  })

  it("names the symbol of each download action", () => {
    expect(downloadIcon("download")).toBe("arrow.down.circle")
    expect(downloadIcon("retry")).toBe("arrow.down.circle")
    expect(downloadIcon("cancel")).toBe("xmark.circle")
    expect(downloadIcon("delete")).toBe("trash")
  })
})

describe("undoDownloads", () => {
  it("brings back what archiving deleted or stopped", () => {
    expect(undoDownloads(false, "delete")).toBe(true)
    expect(undoDownloads(false, "cancel")).toBe(true)
  })

  it("downloads nothing that was not on the phone or on its way", () => {
    expect(undoDownloads(false, "download")).toBe(false)
    expect(undoDownloads(false, "retry")).toBe(false)
    expect(undoDownloads(false, null)).toBe(false)
  })

  it("downloads nothing when Unarchive is taken back", () => {
    expect(undoDownloads(true, "delete")).toBe(false)
  })
})

describe("queuedLine", () => {
  it("says what became of an episode that is new in Up Next", () => {
    expect(queuedLine("next", false)).toBe("Playing Next")
    expect(queuedLine("last", false)).toBe("Added to Up Next")
  })

  it("does not call one added that waited there already and only moved", () => {
    expect(queuedLine("next", true)).toBe("Playing Next")
    expect(queuedLine("last", true)).toBe("Playing Last")
  })
})

describe("showMenuLayout", () => {
  const show = { followed: true, latest: true, settings: true }

  it("is Apple's menu for a show, with its newest episode", () => {
    const layout = showMenuLayout(show)
    expect(titles(layout.top)).toEqual(["Unfollow", "Share"])
    expect(layout.top[0]?.destructive).toBe(true)
    expect(layout.groups.map(titles)).toEqual([
      ["Play Latest Episode"],
      ["Go to Show", "Settings"],
    ])
  })

  it("offers Follow and no settings for a show that is not followed", () => {
    const layout = showMenuLayout({
      followed: false,
      latest: false,
      settings: false,
    })
    expect(titles(layout.top)).toEqual(["Follow", "Share"])
    expect(layout.groups.map(titles)).toEqual([["Go to Show"]])
  })

  it("does not lead to the page it stands on", () => {
    const layout = showMenuLayout({ ...show, here: true, settings: false })
    expect(layout.groups.map(titles)).toEqual([["Play Latest Episode"]])
  })
})
