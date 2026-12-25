// The files that the Swift side of Podcasts keeps in its folder, for look.sh's made-up library (see
// README.md): the downloads with their ad marks and transcripts, the queue, the time listened and
// the skips.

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

/** Where in the episode, how long, what it is, how sure the phone is, who pays and how it begins. */
const ADS = `
0.029 | 62 | ad      | sure   | Gull Paint            | This part of the show is paid for by Gull Paint, the paint that stays where you put it, in every weather there is.
0.399 | 79 | ad      | sure   | Peder's Rope          | Rope is rope until you need it.
0.665 | 35 | ownPlug | sure   |                       | If you like the show, you can buy us a tin.
0.921 | 71 | promo   | unsure | The Unfinished Bridge | Next week on our other show
`
  .trim()
  .split("\n")
  .map((line) => line.split("|").map((word) => word.trim()))

/** A day as the app names it, in the phone's own time. */
function dayName(at) {
  const date = new Date(at)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-")
}

/** The marks of a copy that the Mac prepared: the app shows those as they are. */
function adMarks(seconds, count, sha256) {
  return {
    version: 1,
    sha256,
    detector: "apple-on-device",
    detectorVersion: "prepared",
    prepared: true,
    osVersion: "",
    duration: seconds,
    ads: ADS.slice(0, count).map(
      ([share, long, kind, confidence, advertiser, firstWords]) => {
        const start = Math.round(share * seconds)
        return {
          start,
          end: start + Number(long),
          kind,
          advertiser,
          firstWords,
          confidence,
        }
      },
    ),
    undone: [],
    asks: [],
  }
}

/** The last skips, newest first: most were right, one in ten was taken back. */
function skips(now) {
  const outcomes =
    "kept kept kept undone kept trimmed kept kept maybeMissed kept".split(" ")
  return Array.from({ length: 34 }, (_, n) => {
    const key = DOWNLOADED[n % DOWNLOADED.length]
    const outcome = outcomes[n % outcomes.length]
    return JSON.stringify({
      time: (now - n * 7 * HOUR) / 1000,
      episode: idOf(key),
      show: `look-${key.split(" ")[0]}`,
      start: 90 + n * 11,
      end: 150 + n * 12,
      kind: "ad",
      confidence: n % 4 === 0 ? "unsure" : "sure",
      outcome,
      ...(outcome === "trimmed" && { outcomeSeconds: 6 }),
    })
  })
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
  return {
    "index.json": JSON.stringify({ version: 1, entries }),
    "up-next.json": JSON.stringify({ items }),
    "stats.json": JSON.stringify(stats),
    "skip-log.jsonl": `${skips(now).join("\n")}\n`,
    ...Object.fromEntries(beside),
  }
}
