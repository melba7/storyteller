// The playlists and bookmarks of look.sh's made-up library (see README.md).
import { idOf } from "./look-kept.mjs"

const DAY = 24 * 3_600_000

const list = (text) => text.split(",")
const PLAYLISTS = [
  [
    "look-drive",
    "For the long drive",
    list(
      "cartographers 3,cartographers 2,cartographers 1,cartographers 0,long 3,bridge 1,tea 4,violin 1,odd 2,trail 3,harbour 1,algorithm 3",
    ),
  ],
  [
    "look-kitchen",
    "Sunday kitchen",
    list("bread 0,bread 1,bread 2,noon 1,planets 2"),
  ],
]
/** The episode, the second, what it is called, and the words that were said then. */
const BOOKMARKS = `
harbour 0 | 412 | The tins, counted twice | There were ninety tins, and then there were eighty-eight, and nobody in the room looked at anybody else.
harbour 0 | 1130 | What the woman from the ridge said | It is for the keeper of the light, she said, and then she would not sit down until somebody had read it.
tea 4 | 2210 | Bookmark at 36:50 |
long 3 | 5400 | Yellow, and why it was always yellow | They had a great deal of yellow left over from the trams. That is the whole story, and it took us four years to find it.
algorithm 2 | 1980 | Nonna on passwords | If I write it on the fridge so that I remember it, then the fridge knows it too, and the fridge gets visitors.
bridge 0 | 640 | Bookmark at 10:40 |
moss 3 | 905 | Holding on with nothing | It isn't holding on. It is lying there, very light, and nobody has ever had a reason to move it.
`
  .trim()
  .split("\n")
  .map((line) => line.split("|").map((word) => word.trim()))

/** An episode in a playlist keeps a copy of itself and its show, for when the show is let go. */
function snapshotOf({ episode, show }, base) {
  return JSON.stringify({
    episode: {
      id: episode.id,
      showId: show.id,
      guid: episode.guid,
      title: episode.title,
      publishedAt: episode.publishedAt,
      durationSeconds: episode.seconds,
      notes: episode.notes,
      audioUrl: `${base}/${episode.guid}.m4a`,
      audioType: "audio/x-m4a",
      audioBytes: null,
      imageUrl: null,
      season: null,
      number: null,
      transcriptUrl: null,
      transcriptType: null,
      chaptersUrl: null,
      people: [],
    },
    show: {
      id: show.id,
      feedUrl: show.feed_url,
      title: show.title,
      author: show.author,
      imageUrl: show.image_url,
      link: show.link,
      language: "en",
    },
  })
}

/**
 * Two playlists filled by hand and one by its rules, beside the three every library starts with.
 * `add` takes a table and a row of it, `episodes` has every episode by its short name.
 */
export function playlistRows(add, episodes, base, now) {
  const rules = {
    showIds: null,
    played: ["unplayed"],
    release: "any",
    shorterThan: 20,
    longerThan: null,
    downloaded: "any",
    starredOnly: false,
  }
  const row = { sort: "newest", created_at: now }
  add("playlists", {
    id: "look-short",
    title: "Under twenty minutes",
    position: 3,
    rules: JSON.stringify(rules),
    kind: "smart",
    ...row,
  })
  PLAYLISTS.forEach(([id, title, keys], at) => {
    add("playlists", {
      id,
      title,
      position: 4 + at,
      rules: "{}",
      kind: "manual",
      ...row,
    })
    keys.forEach((key, position) =>
      add("playlist_items", {
        playlist_id: id,
        episode_id: idOf(key),
        position,
        snapshot: snapshotOf(episodes.get(key), base),
        added_at: now,
      }),
    )
  })
}

export function bookmarkRows(add, now) {
  BOOKMARKS.forEach(([key, at, title, words], n) =>
    add("bookmarks", {
      id: `look-bookmark-${n}`,
      episode_id: idOf(key),
      position_seconds: Number(at),
      title,
      created_at: Math.round(now - (n * 2 + 0.2) * DAY),
      words: words || null,
    }),
  )
}
