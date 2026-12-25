// The charts of look.sh's made-up library (see README.md), as the app keeps them for a day in its
// cache (charts.ts, topEpisodes.ts). With them there it asks nobody, so no real show turns up in a
// picture, also not on a phone where nothing is followed yet.
import { chance } from "./look-draw.mjs"
import { episodesOf } from "./look-episodes.mjs"
import { CHART_SHOWS, SHOWS } from "./look-titles.mjs"
import { sql } from "./made-books.mjs"

const HOUR = 3_600_000
const GENRES =
  "1301 1321 1303 1304 1483 1511 1512 1487 1305 1502 1310 1489 1314 1533 1324 1545 1318 1488 1309".split(
    " ",
  )
const EPISODES = [
  "The night the lift stopped between two floors",
  "What nobody tells you about the second week",
  "An honest answer",
  "Live from a very cold tent",
  "The interview she walked out of, and the one she came back for",
  "Part three: the key",
  "We were wrong about the soup",
  "How to leave a party",
  "Eleven questions for a lighthouse",
  "The other brother",
]

const entry = (file, title, author, appleId, base) => ({
  appleId: String(appleId),
  title,
  author,
  feedUrl: `${base}/${file}.xml`,
  imageUrl: `${base}/${file}.jpg`,
})

/** A chart of 24 shows: the given ones on top, and then the others in an order of its own. */
function mixed(seed, first, others) {
  const next = chance(seed)
  const rest = others
    .filter((show) => !first.includes(show))
    .map((show) => [next(), show])
    .sort(([a], [b]) => a - b)
  return [...first, ...rest.map(([, show]) => show)].slice(0, 24)
}

/** All that one publisher makes, as publisher.ts keeps it: the followed shows, and 13 others. */
const publisher = (author, own, shows) => ({
  more: false,
  shows: [
    ...own.filter((show) => show.author === author),
    ...shows.slice(4, 17),
  ].map(({ appleId, ...show }) => ({ ...show, id: appleId, author })),
})

/**
 * The rows of the charts: the top shows, the top of every category, the top episodes, and one
 * publisher's shows.
 */
export function chartRows(base, now) {
  const shows = CHART_SHOWS.map(({ title, author }, n) =>
    entry(`chart-${n}`, title, author, 990_000 + n, base),
  )
  const own = SHOWS.map(({ file, title, author }, n) =>
    entry(file, title, author, 980_000 + n, base),
  )
  const top = [shows[0], own[2], shows[14], shows[36], own[0], shows[4]]
  const rows = [["chart:top", mixed("top", top, shows)]]
  for (const genre of GENRES) {
    const first = shows.filter((_, n) => CHART_SHOWS[n].genre === genre)
    rows.push([`chart:${genre}`, mixed(genre, first, shows)])
  }
  const next = chance("top episodes")
  const episodes = shows.slice(0, 30).map((show, n) => ({
    episodeId: String(970_000 + n),
    title: EPISODES[n % EPISODES.length],
    showId: show.appleId,
    showName: show.title,
    imageUrl: show.imageUrl,
    explicit: n % 7 === 3,
    feedUrl: show.feedUrl,
    publishedAt: Math.round(now - (3 + next() * 90) * HOUR),
    durationSeconds: Math.round(900 + next() * 6000),
    guid: `chart-${n}`,
    audioUrl: `${base}/chart-${n}.m4a`,
  }))
  rows.push(["chart:top-episodes-2", episodes])
  rows.push([
    "publisher:gullpointradio",
    publisher("Gull Point Radio", own, shows),
  ])
  return rows.map(
    ([key, value]) =>
      `INSERT OR REPLACE INTO cache (key, value, saved_at) VALUES (${sql(key)}, ${sql(JSON.stringify(value))}, ${now});`,
  )
}

/** The feed of the first show in the charts, which is the one the preview page opens. */
export function showsOfCharts(feed, base, now) {
  const show = {
    ...CHART_SHOWS[0],
    file: "chart-0",
    categories: ["Society & Culture"],
    about:
      "Somebody is always awake. Every week we take the calls that nobody else picks up, and stay on the line until morning. Two hosts, one telephone and no advice.",
  }
  const episodes = episodesOf(SHOWS[1], now)
    .slice(1, 40)
    .map((episode) => ({ ...episode, guid: `chart-0-${episode.guid}` }))
  return { "chart-0.xml": feed(show, episodes, base) }
}
