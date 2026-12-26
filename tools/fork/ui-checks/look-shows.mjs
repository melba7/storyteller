// The podcasts that look.sh fills the app with (see README.md): eighteen followed shows with their
// episodes, some played, some begun and some on the phone, playlists and bookmarks, and charts full
// of shows nobody follows. Everything is made at run time, on the Mac, and none of it is ever
// committed.
import { lookOf } from "./look-books.mjs"
import { chartRows, showsOfCharts } from "./look-charts.mjs"
import { coverSvg } from "./look-covers.mjs"
import { chance, xml } from "./look-draw.mjs"
import { episodesOf, transcript } from "./look-episodes.mjs"
import { idOf, keptFiles } from "./look-kept.mjs"
import { bookmarkRows, playlistRows } from "./look-lists.mjs"
import { CHART_SHOWS, SHOWS } from "./look-titles.mjs"
import { sql } from "./made-books.mjs"

const DAY = 24 * 3_600_000
/** How long the one sound is that every episode plays, in seconds. The one in the player is as long. */
export const SOUND_SECONDS = 3312

/** How far the listener is in the episodes they have begun. "tea 1" is the second newest of Tea. */
const BEGUN = {
  "harbour 0": 1187 / SOUND_SECONDS,
  "tea 1": 0.44,
  "algorithm 2": 0.81,
  "ledger 1": 0.12,
  "overtime 3": 0.6,
  "bridge 0": 0.31,
  "odd 1": 0.9,
  "long 3": 0.27,
  "violin 0": 0.05,
}
const list = (text) => text.split(",")
const SAVED = list(
  "harbour 3,tea 4,moss 3,bridge 1,long 3,algorithm 3,odd 2,cartographers 1,bread 3,trail 3",
)
const CHAPTERS = [
  [0, "The empty mooring"],
  [185, "What the harbour master counted, and why he counted it twice"],
  [742, "The ice at night"],
  [1130, "The woman from the ridge"],
  [1655, "A letter nobody signed"],
  [2240, "The boathouse"],
  [2960, "Next week, weather permitting"],
]
/** How many of each show's newest episodes the listener has not come to yet. */
const FRESH = [3, 2, 4, 1, 3, 5, 1, 2, 4, 2, 6, 3, 1, 2, 5, 1, 2, 3]

/** The covers of the shows as SVG, by their path. They never change. */
export function showMedia() {
  const draw = (title, by, cover) =>
    coverSvg({ title, by, ...lookOf(cover), width: 1200, height: 1200 })
  return Object.fromEntries([
    ...SHOWS.map(({ file, title, author, cover }) => [
      `feeds/${file}.svg`,
      draw(title, author.length > 40 ? "" : author, cover),
    ]),
    ...CHART_SHOWS.map(({ title, author, cover }, n) => [
      `feeds/chart-${n}.svg`,
      draw(title, author, cover),
    ]),
  ])
}

/** A feed as bare as one can be: no picture, no episodes, no category. */
const BARE_FEED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>The Attic Weather Service</title>
<description>Somebody has to look up. We begin as soon as the ladder is mended.</description>
</channel></rss>
`

/** The files that an episode's row links to. The app takes them from the feed at every reading. */
function linksOf(key, base) {
  if (key !== "harbour 0") return {}
  return {
    transcript_url: `${base}/transcript.vtt`,
    transcript_type: "text/vtt",
    chapters_url: `${base}/chapters.json`,
  }
}

function feed(show, episodes, base) {
  const { file, title, author, categories, about } = show
  const season = (episode) =>
    episode.season
      ? `<itunes:season>${episode.season}</itunes:season><itunes:episode>${episode.number}</itunes:episode>`
      : ""
  const links = (at) => {
    const { transcript_url, transcript_type, chapters_url } = linksOf(
      `${file} ${at}`,
      base,
    )
    return transcript_url
      ? `<podcast:transcript url="${transcript_url}" type="${transcript_type}"/><podcast:chapters url="${chapters_url}" type="application/json+chapters"/>`
      : ""
  }
  const items = episodes.map(
    (episode, at) => `<item><title>${xml(episode.title)}</title>
<guid isPermaLink="false">${episode.guid}</guid>
<pubDate>${new Date(episode.publishedAt).toUTCString()}</pubDate>
<description>${xml(episode.notes)}</description>
<itunes:duration>${episode.seconds}</itunes:duration>${season(episode)}${links(at)}
<enclosure url="${base}/${episode.guid}.m4a" length="41000000" type="audio/x-m4a"/></item>`,
  )
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>
<title>${xml(title)}</title><link>https://example.com/${file}</link>
<description>${xml(about)}</description><language>en</language>
<itunes:author>${xml(author)}</itunes:author><itunes:image href="${base}/${file}.jpg"/>
${categories.map((name) => `<itunes:category text="${xml(name)}"/>`).join("")}
${items.join("\n")}
</channel></rss>
`
}

/**
 * An episode's notes as the app's feed reader keeps them (FeedText.swift and FeedLinks.swift of
 * PodcastKit): lines without tags, and a link as `[its words](its address)`.
 */
const plainNotes = (html) =>
  html
    .replaceAll(/<a href="([^"]+)">(.*?)<\/a>/g, "[$2]($1)")
    .replaceAll(/<\/(?:p|li)>/g, "\n")
    .replaceAll(/<[^>]+>/g, "")
    .replaceAll(/\n{3,}/g, "\n\n")
    .trim()

/** The row of one episode, with what the listener did with it. `next` gives chances from 0 to 1. */
function episodeRow({ episode, show, key, isNew, base, now, next }) {
  const begun = BEGUN[key]
  const played = begun === undefined && !isNew && next() < 0.86
  const late = episode.publishedAt + (0.4 + next()) * DAY
  const heard =
    key === "harbour 0" ? now - DAY / 72 : now - (2 + next() * 60) * (DAY / 24)
  // The player opens with the episode that was heard last, which is harbour's newest.
  const last = begun ? heard : played ? Math.min(late, now - DAY / 8) : null
  const recent = begun || now - episode.publishedAt < 40 * DAY
  return {
    id: episode.id,
    show_id: show.id,
    guid: episode.guid,
    title: episode.title,
    published_at: episode.publishedAt,
    duration_seconds: episode.seconds,
    notes: plainNotes(episode.notes),
    audio_url: `${base}/${episode.guid}.m4a`,
    audio_type: "audio/x-m4a",
    audio_bytes: 41_000_000,
    season: episode.season,
    number: episode.number,
    position_seconds: Math.round((begun ?? 0) * episode.seconds),
    played: played ? 1 : 0,
    last_played_at: recent && last ? Math.round(last) : null,
    history_at: recent && last ? Math.round(last) : null,
    starred_at: SAVED.includes(key)
      ? now - (SAVED.indexOf(key) * 3 + 1) * DAY
      : null,
    ...linksOf(key, base),
  }
}

/**
 * Everything of the podcasts but the pictures: the rows (`sql`), the feeds to serve, the files
 * Swift keeps, and the ids that pages are opened with. `colours` is the main colour of each show's
 * cover as the app measured it in an earlier run, `sound` the SHA-256 of the one sound.
 */
export function showData({ base, now, colours, sound }) {
  const lines = ["PRAGMA foreign_keys = ON;", "BEGIN;", ...chartRows(base, now)]
  const add = (table, row) =>
    lines.push(
      `INSERT INTO ${table} (${Object.keys(row).join(", ")}) VALUES (${Object.values(row).map(sql).join(", ")});`,
    )
  const feeds = {}
  const episodes = new Map()
  SHOWS.forEach((made, at) => {
    const { file, title, author, categories, about } = made
    const all = episodesOf(made, now)
    const first = file === "harbour"
    if (first) all[0].seconds = SOUND_SECONDS
    const show = {
      id: `look-${file}`,
      feed_url: `${base}/${file}.xml`,
      title,
      author,
      description: about,
      image_url: `${base}/${file}.jpg`,
      link: `https://example.com/${file}`,
      language: "en",
      added_at: now - (400 - at * 17) * DAY,
      refreshed_at: now,
      categories: JSON.stringify(categories),
      artwork_color: colours[file],
      ...(first && {
        funding: `[{"url":"https://example.com/support","text":"Buy us a tin of paint"}]`,
      }),
    }
    add("shows", show)
    // The app sends this mark along when it asks whether the feed has changed, and is told no.
    const mark = JSON.stringify({ etag: '"look"', hash: "0" })
    add("cache", {
      key: `feed-mark:${show.id}`,
      value: JSON.stringify({ url: show.feed_url, mark }),
      saved_at: now,
    })
    const next = chance(`played ${file}`)
    all.forEach((episode, n) => {
      const key = `${file} ${n}`
      episodes.set(key, { episode, show })
      const isNew = n < FRESH[at]
      add(
        "episodes",
        episodeRow({ episode, show, key, isNew, base, now, next }),
      )
    })
    feeds[`${file}.xml`] = feed(made, all, base)
  })
  Object.assign(feeds, showsOfCharts(feed, base, now), {
    "bare.xml": BARE_FEED,
    "transcript.vtt": transcript(SOUND_SECONDS),
    "chapters.json": JSON.stringify({
      version: "1.2.0",
      chapters: CHAPTERS.map(([startTime, title]) => ({ startTime, title })),
    }),
  })
  playlistRows(add, episodes, base, now)
  bookmarkRows(add, now)
  lines.push("COMMIT;")
  return {
    sql: `${lines.join("\n")}\n`,
    feeds,
    files: keptFiles({ episodes, begun: BEGUN, base, now, sound }),
    ids: {
      show: "look-harbour",
      showLong: "look-long",
      showPlain: "look-tea",
      episode: idOf("harbour 0"),
      episodeNew: idOf("tea 0"),
      playlist: "starter-new-releases",
      playlistOwn: "look-drive",
      preview: `${base}/chart-0.xml`,
      previewBare: `${base}/bare.xml`,
      previewGone: `${base}/not-there.xml`,
      genre: "1533",
    },
  }
}
