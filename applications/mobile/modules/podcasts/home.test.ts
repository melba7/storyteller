// LOFI-FORK: the podcasts section's Home (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  NEXT_LIMIT,
  mightLike,
  nextCards,
  orderUpNextShelf,
  rankTopShows,
} from "./home"
import { cardLine } from "./homeLook"
import { SHOW_PLAYS_SQL, UP_NEXT_CANDIDATES_SQL } from "./homeSql"
import type { UpNextItem } from "./index"
import { type Show, type StoredEpisode, episodeFromRow } from "./library"
import { addEpisode, addShow, openTestDatabase } from "./testDatabase"

function episode(values: Partial<StoredEpisode> & { id: string }) {
  return {
    showId: "s1",
    publishedAt: 1000,
    positionSeconds: 0,
    played: false,
    archived: false,
    lastPlayedAt: null,
    ...values,
  } as StoredEpisode
}

const ids = (list: { episode: StoredEpisode }[]) =>
  list.map((entry) => entry.episode.id)

describe("nextCards", () => {
  const item = (id: string, values: Partial<UpNextItem> = {}): UpNextItem => ({
    id,
    showId: "s1",
    url: `https://a.example/${id}.mp3`,
    type: "audio/mpeg",
    title: `Title ${id}`,
    showTitle: "A Show",
    artworkUrl: "https://a.example/cover.jpg",
    duration: 1800,
    position: 0,
    notes: "<p>The first words.</p>",
    ...values,
  })
  const shows = new Map([["s1", {}]])
  const DAY = 24 * 60 * 60 * 1000

  it("keeps the order of the queue, whatever the episodes' dates and places are", () => {
    const queue = ["c", "a", "b"].map((id) => item(id))
    const rows = [
      episode({ id: "a", publishedAt: 9000 }),
      episode({ id: "b", positionSeconds: 60, lastPlayedAt: 9000 }),
      episode({ id: "c", publishedAt: 1 }),
    ]
    const cards = nextCards(queue, rows, shows)
    expect(ids(cards)).toEqual(["c", "a", "b"])
    expect(cards.map(({ kind }) => kind)).toEqual(["new", "new", "resume"])
    expect(cards.map(({ queued }) => queued?.item.id)).toEqual(["c", "a", "b"])
  })

  it("shows the first nine of a long queue", () => {
    const queue = Array.from({ length: 30 }, (_, n) => item(`e${n}`))
    expect(NEXT_LIMIT).toBe(9)
    expect(ids(nextCards(queue, [], shows))).toEqual(
      queue.slice(0, 9).map(({ id }) => id),
    )
  })

  it("stands at once from what the queue knows, and nothing but the date comes later", () => {
    const now = 40 * DAY
    const queue = [item("a", { position: 60 }), item("b")]
    const known = {
      title: "Title a",
      notes: "<p>The first words.</p>",
      imageUrl: "https://a.example/cover.jpg",
      durationSeconds: 1800,
      positionSeconds: 60,
    }
    const before = nextCards(queue, [], shows)
    expect(before[0]!.episode).toMatchObject(known)
    expect(before.map((card) => cardLine(card, now))).toEqual(["Resume", "New"])
    const after = nextCards(
      queue,
      [
        episode({ id: "a", ...known, lastPlayedAt: now - 5 * DAY }),
        episode({ id: "b", publishedAt: now - DAY }),
      ],
      shows,
    )
    expect(after.map((card) => cardLine(card, now))).toEqual([
      "Resume · 5d ago",
      "New · 1d ago",
    ])
    // Neither is taken for an episode without a page while it is read.
    for (const cards of [before, after]) {
      expect(cards.map(({ queued }) => queued?.stored)).toEqual([true, true])
    }
  })

  it("has a card without a page for an episode whose show is not in the library", () => {
    const strangers = [
      item("x", { showId: "gone" }),
      item("y", { showId: null }),
    ]
    const cards = nextCards(strangers, [], shows)
    expect(cards.map(({ queued }) => queued?.stored)).toEqual([false, false])
    expect(cards[0]!.episode.title).toBe("Title x")
    // An old queue names no show, but the library has the episode.
    const [old] = nextCards(
      [item("z", { showId: null })],
      [episode({ id: "z" })],
      shows,
    )
    expect(old!.queued?.stored).toBe(true)
  })

  it("says that a queued episode was played", () => {
    const [card] = nextCards(
      [item("a")],
      [episode({ id: "a", played: true, positionSeconds: 1790 })],
      shows,
    )
    expect(card!.kind).toBe("played")
  })
})

describe("orderUpNextShelf", () => {
  it("puts episodes in progress first, the one played last first", () => {
    const shelf = orderUpNextShelf([
      episode({ id: "new", showId: "s1", publishedAt: 9000 }),
      episode({ id: "old", positionSeconds: 5, lastPlayedAt: 100 }),
      episode({ id: "recent", positionSeconds: 5, lastPlayedAt: 200 }),
    ])
    expect(ids(shelf)).toEqual(["recent", "old", "new"])
    expect(shelf.map((entry) => entry.kind)).toEqual([
      "resume",
      "resume",
      "new",
    ])
  })

  it("orders the new ones by date and keeps one per show", () => {
    const shelf = orderUpNextShelf([
      episode({ id: "a1", showId: "a", publishedAt: 100 }),
      episode({ id: "b1", showId: "b", publishedAt: 300 }),
      episode({ id: "a2", showId: "a", publishedAt: 200 }),
    ])
    expect(ids(shelf)).toEqual(["b1", "a2"])
  })

  it("never lists an episode twice", () => {
    const shelf = orderUpNextShelf([
      episode({ id: "x", positionSeconds: 5, lastPlayedAt: 1 }),
      episode({ id: "x", positionSeconds: 5, lastPlayedAt: 1 }),
    ])
    expect(ids(shelf)).toEqual(["x"])
  })

  it("leaves out played and archived ones", () => {
    expect(
      orderUpNextShelf([
        episode({ id: "p", played: true, positionSeconds: 5 }),
        episode({ id: "r", archived: true }),
      ]),
    ).toEqual([])
  })

  it("counts an added file only while it is in progress", () => {
    const shelf = orderUpNextShelf([
      episode({ id: "f1", showId: "local-files", publishedAt: 9000 }),
      episode({
        id: "f2",
        showId: "local-files",
        positionSeconds: 3,
        lastPlayedAt: 5,
      }),
    ])
    expect(ids(shelf)).toEqual(["f2"])
  })

  it("holds at most 20", () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      episode({ id: `e${i}`, showId: `s${i}`, publishedAt: i }),
    )
    expect(orderUpNextShelf(many)).toHaveLength(20)
    expect(ids(orderUpNextShelf(many, 3))).toEqual(["e29", "e28", "e27"])
  })

  it("keeps half of the places for new episodes, however many were started", () => {
    const started = Array.from({ length: 30 }, (_, i) =>
      episode({ id: `r${i}`, positionSeconds: 5, lastPlayedAt: i }),
    )
    const fresh = Array.from({ length: 12 }, (_, i) =>
      episode({ id: `n${i}`, showId: `show${i}`, publishedAt: i }),
    )
    const kinds = (list: ReturnType<typeof orderUpNextShelf>, kind: string) =>
      list.filter((entry) => entry.kind === kind).length
    const shelf = orderUpNextShelf([...started, ...fresh])
    expect(shelf).toHaveLength(20)
    expect(kinds(shelf, "new")).toBe(10)
    // Fewer new ones leave their places to the started ones.
    expect(
      kinds(orderUpNextShelf([...started, ...fresh.slice(0, 2)]), "resume"),
    ).toBe(18)
  })

  it("puts undated episodes after dated ones", () => {
    const shelf = orderUpNextShelf([
      episode({ id: "u", showId: "a", publishedAt: null }),
      episode({ id: "d", showId: "b", publishedAt: 1 }),
    ])
    expect(ids(shelf)).toEqual(["d", "u"])
  })
})

describe("the shelf's SQL", () => {
  function setup() {
    const db = openTestDatabase()
    addShow(db, "s1")
    addShow(db, "s2")
    addShow(db, "local-files", "Your files")
    return db
  }
  function shelfIds(db: ReturnType<typeof setup>) {
    const found = db.prepare(UP_NEXT_CANDIDATES_SQL).all()
    return orderUpNextShelf(
      (found as Record<string, unknown>[]).map(episodeFromRow),
    ).map((entry) => `${entry.kind}:${entry.episode.id}`)
  }

  it("gives resumed episodes, then the newest unplayed one of each show", () => {
    const db = setup()
    addEpisode(db, { id: "a1", show_id: "s1", published_at: 100 })
    addEpisode(db, { id: "a2", show_id: "s1", published_at: 200 })
    addEpisode(db, { id: "b1", show_id: "s2", published_at: 150 })
    addEpisode(db, {
      id: "b0",
      show_id: "s2",
      published_at: 50,
      position_seconds: 30,
      last_played_at: 7,
    })
    expect(shelfIds(db)).toEqual(["resume:b0", "new:a2", "new:b1"])
  })

  it("reads only the start of long notes, for both kinds of episode", () => {
    const db = setup()
    const notes = "n".repeat(5000)
    addEpisode(db, { id: "a1", show_id: "s1", published_at: 100, notes })
    addEpisode(db, {
      id: "b0",
      show_id: "s2",
      published_at: 50,
      position_seconds: 30,
      notes,
    })
    const found = db.prepare(UP_NEXT_CANDIDATES_SQL).all()
    expect(
      (found as Record<string, unknown>[]).map((row) => [
        String(row["notes"]).length,
        row["notes_cut"],
      ]),
    ).toEqual([
      [1000, 1],
      [1000, 1],
    ])
  })

  it("skips a played newest episode and takes the next unplayed one", () => {
    const db = setup()
    addEpisode(db, { id: "a1", show_id: "s1", published_at: 100 })
    addEpisode(db, { id: "a2", show_id: "s1", published_at: 200, played: 1 })
    addEpisode(db, { id: "a3", show_id: "s1", published_at: 300, archived: 1 })
    expect(shelfIds(db)).toEqual(["new:a1"])
  })

  it("lists a file added by the listener only while in progress", () => {
    const db = setup()
    addEpisode(db, { id: "f1", show_id: "local-files", published_at: 100 })
    addEpisode(db, {
      id: "f2",
      show_id: "local-files",
      published_at: 90,
      position_seconds: 4,
      last_played_at: 1,
    })
    expect(shelfIds(db)).toEqual(["resume:f2"])
  })

  it("does not repeat an episode that is both in progress and the newest", () => {
    const db = setup()
    addEpisode(db, {
      id: "a1",
      show_id: "s1",
      published_at: 100,
      position_seconds: 9,
      last_played_at: 1,
    })
    expect(shelfIds(db)).toEqual(["resume:a1"])
  })
})

describe("rankTopShows", () => {
  const show = (id: string, title = id) => ({ id, title }) as Show
  const shows = [show("a"), show("b"), show("c"), show("local-files")]

  it("puts the most recently listened shows first, then the newest episodes", () => {
    const ranked = rankTopShows(
      shows,
      new Map([["b", 50]]),
      new Map([
        ["a", 10],
        ["c", 20],
      ]),
    )
    expect(ranked.map((s) => s.id)).toEqual(["b", "c", "a"])
  })

  it("uses the title when nothing else tells them apart, and caps the list", () => {
    const ranked = rankTopShows(shows, new Map(), new Map(), 2)
    expect(ranked.map((s) => s.id)).toEqual(["a", "b"])
  })
})

describe("the plays SQL", () => {
  it("gives each followed show's last listen from the history", () => {
    const db = openTestDatabase()
    addShow(db, "s1")
    addShow(db, "local-files", "Your files")
    addEpisode(db, { id: "a", show_id: "s1", history_at: 10 })
    addEpisode(db, { id: "b", show_id: "s1", history_at: 30 })
    addEpisode(db, { id: "c", show_id: "s1", history_at: null })
    addEpisode(db, { id: "f", show_id: "local-files", history_at: 99 })
    expect(db.prepare(SHOW_PLAYS_SQL).all()).toEqual([
      { show_id: "s1", last_at: 30 },
    ])
  })
})

describe("mightLike", () => {
  const show = (id: string) => ({
    appleId: id,
    title: id,
    author: "",
    feedUrl: `https://feeds.test/${id}`,
    imageUrl: null,
  })
  const titles = (list: { title: string }[]) => list.map(({ title }) => title)

  it("takes the categories in turn, and no show twice", () => {
    const suggestions = [
      { shows: ["n1", "n2", "n3"].map(show) },
      { shows: ["c1", "n1", "c3"].map(show) },
    ]
    expect(titles(mightLike(suggestions))).toEqual([
      "n1",
      "c1",
      "n2",
      "n3",
      "c3",
    ])
    expect(titles(mightLike(suggestions, 2))).toEqual(["n1", "c1"])
    expect(mightLike([])).toEqual([])
  })
})
