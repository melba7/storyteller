// The files that the Swift side of Podcasts keeps in its folder, for look.sh's made-up library (see
// README.md): the downloads with their ad marks and transcripts, the queue, the time listened, and
// what was skipped.
import { adMarks, skips, tally, taught } from "./look-ads.mjs"
import { ownTranscript } from "./look-episodes.mjs"

const HOUR = 3_600_000
const DAY = 24 * HOUR

export const DOWNLOADED =
  "harbour 0,noon 0,tea 0,algorithm 0,overtime 0,bread 0,bridge 0,long 3,cartographers 0,odd 0,ledger 1,moss 1,violin 0".split(
    ",",
  )
const QUEUE =
  "noon 0,algorithm 0,tea 0,overtime 2,bread 0,bridge 1,planets 1,long 3,odd 2,cartographers 0".split(
    ",",
  )

/** A day as the app names it, in the phone's own time. */
function dayName(at) {
  const date = new Date(at)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-")
}

/** The id of an episode from its short name: "harbour 0" is the newest one of that show. */
export const idOf = (key) => `look-${key.replace(" ", "-")}`

/**
 * The files by their name in the Podcasts folder. `episodes` has every episode with its show's row
 * by its short name, `begun` how far the listener is in some, `sound` the hash of the one sound
 * that every download plays (look.mjs puts it there).
 */
export function keptFiles({ episodes, begun, base, now, sound }) {
  const day = (at) => new Date(at).toISOString().replace(/\.\d+Z$/, "Z")
  const urlOf = ({ guid }) => `${base}/${guid}.m4a`
  const entries = DOWNLOADED.map((key, n) => ({
    episodeId: idOf(key),
    url: urlOf(episodes.get(key).episode),
    fileExtension: "m4a",
    state: {
      kind: "downloaded",
      file: `${sound}.m4a`,
      sha256: sound,
      bytes: Math.round(episodes.get(key).episode.seconds * 14_800),
      date: day(now - n * 5 * HOUR),
    },
    updatedAt: day(now - n * 5 * HOUR),
    automatic: n % 3 === 1,
  }))
  const items = QUEUE.map((key) => {
    const { episode, show } = episodes.get(key)
    return {
      id: episode.id,
      url: urlOf(episode),
      type: "audio/x-m4a",
      title: episode.title,
      showTitle: show.title,
      artworkUrl: show.image_url,
      duration: episode.seconds,
      position: Math.round((begun[key] ?? 0) * episode.seconds),
      showId: show.id,
      language: "en",
      notes: episode.notes,
      showLink: show.link,
    }
  })
  const days = Array.from({ length: 45 }, (_, ago) => [
    dayName(now - ago * DAY),
    ((ago * 53) % 140) * 60,
  ]).filter(([, seconds]) => seconds > 0)
  const stats = {
    listened: 742 * 3600,
    savedBySpeed: 61 * 3600,
    savedBySkipping: 9.4 * 3600,
    savedByTrim: 5.1 * 3600,
    savedByAds: 21.7 * 3600,
    savedByChapters: 1.2 * 3600,
    adSkips: 1204,
    adUndone: 17,
    adTooFar: 9,
    days: Object.fromEntries(days),
  }
  // A simulator can neither write down what is said nor find ads, and says so on every download.
  // Mo's phone does both, so both are there already.
  const beside = DOWNLOADED.flatMap((key, n) => {
    const { seconds } = episodes.get(key).episode
    const ads = adMarks(seconds, n === 0 ? 4 : 1 + (n % 3), sound)
    const words = ownTranscript(seconds, sound)
    return [
      [`${idOf(key)}/${sound}.ads.apple-on-device.json`, JSON.stringify(ads)],
      [`${idOf(key)}/${sound}.transcript.json`, JSON.stringify(words)],
    ]
  })
  const showOf = (file) => `look-${file}`
  const skipped = DOWNLOADED.map((key) => ({
    episode: idOf(key),
    show: showOf(key.split(" ")[0]),
  }))
  return {
    "index.json": JSON.stringify({ version: 1, entries }),
    "up-next.json": JSON.stringify({ items }),
    "stats.json": JSON.stringify(stats),
    "skip-log.jsonl": `${skips(skipped, now).join("\n")}\n`,
    "ad-tally.json": JSON.stringify(tally(now, showOf)),
    ...Object.fromEntries(
      Object.entries(taught(now, showOf)).map(([name, content]) => [
        `teaching/${name}`,
        JSON.stringify(content),
      ]),
    ),
    ...Object.fromEntries(beside),
  }
}
