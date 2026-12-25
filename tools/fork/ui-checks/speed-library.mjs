// Makes the big made-up podcast library that speed.sh and duo-drive.sh measure and drive with: the
// rows for the app's podcasts.db, the shows' pictures and one sound. Everything is made at run
// time, on the Mac, and none of it is ever committed. tour-server.mjs serves the pictures and the
// sound to the simulator, so the app asks nothing of the internet for them.
//
//   node speed-library.mjs --out DIR --base http://127.0.0.1:PORT [--shows 40] [--episodes 60]
//
// It writes DIR/podcasts.sql, DIR/show-NN.png and DIR/tone.wav.
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { argv, exit, stdout } from "node:process"
import { pathToFileURL } from "node:url"

import { cover, tones } from "./made-media.mjs"

const FIRST = [
  "Harbour",
  "Lantern",
  "Salt",
  "Gull",
  "Winter",
  "Paper",
  "Quiet",
  "Copper",
]
const SECOND = [
  "Log",
  "Hour",
  "Road",
  "Letters",
  "Kitchen",
  "Signal",
  "Almanac",
  "Bench",
]
const THINGS = [
  "boat",
  "letter",
  "stove",
  "bridge",
  "garden",
  "ferry",
  "window",
  "orchard",
]
const DID = [
  "did not come",
  "was found again",
  "went missing",
  "stayed all winter",
  "came home",
]

const two = (n) => String(n).padStart(2, "0")
const quote = (value) =>
  value === null
    ? "NULL"
    : typeof value === "number"
      ? String(value)
      : `'${String(value).replaceAll("'", "''")}'`

/** The id of show number `n` (from 1), and of its episode number `m` (1 is the newest). */
export const showId = (n) => `speed-show-${two(n)}`
export const episodeId = (n, m) =>
  `speed-episode-${two(n)}-${String(m).padStart(3, "0")}`

/** The title of show number `n`. Every title is different and starts with "The". */
export function showTitle(n) {
  const first = FIRST[(n - 1) % FIRST.length]
  const second = SECOND[Math.floor((n - 1) / FIRST.length) % SECOND.length]
  return `The ${first} ${second}`
}

/** The title of an episode. Its number comes first, so a script can find one by its start. */
export function episodeTitle(n, m) {
  return `${m}. The ${THINGS[(n + m) % THINGS.length]} that ${DID[(n * 3 + m) % DID.length]}`
}

/** The colour of a show's picture: the same show always gets the same one. */
export function colourOf(n) {
  return [40 + ((n * 67) % 160), 50 + ((n * 31) % 150), 60 + ((n * 97) % 140)]
}

/**
 * The SQL that puts `shows` shows with `episodes` episodes each into an empty podcasts.db. The
 * newest episode of every show is a few hours old at `now`, and one comes out each week.
 */
export function librarySql({ shows, episodes, base, now }) {
  const lines = ["BEGIN;"]
  const hour = 3600 * 1000
  for (let n = 1; n <= shows; n++) {
    lines.push(
      `INSERT INTO shows (id, feed_url, title, author, description, image_url, language, added_at, refreshed_at, categories, auto_download, notify) VALUES (${[
        showId(n),
        `${base}/feed-${two(n)}.xml`,
        showTitle(n),
        `${FIRST[n % FIRST.length]} Point Radio`,
        `Every week, one small thing that happened near the ${THINGS[n % THINGS.length]}, told by the people who saw it. Nothing here is real: the show is made for measuring the app.`,
        `${base}/show-${two(n)}.png`,
        "en",
        now - n * 24 * hour,
        now,
        '["Society & Culture"]',
        0,
        0,
      ]
        .map(quote)
        .join(", ")});`,
    )
    for (let m = 1; m <= episodes; m++) {
      lines.push(
        `INSERT INTO episodes (id, show_id, guid, title, published_at, duration_seconds, notes, audio_url, audio_type, audio_bytes, season, number) VALUES (${[
          episodeId(n, m),
          showId(n),
          `guid-${n}-${m}`,
          episodeTitle(n, m),
          now - (n + 2) * hour - (m - 1) * 7 * 24 * hour,
          1200 + ((n * 7 + m * 13) % 40) * 60,
          `<p>What happened to the ${THINGS[(n + m) % THINGS.length]}, and who saw it. It is told in three parts, with a walk to the water between them.</p><p>Nothing here is real.</p>`,
          `${base}/episode-${n}-${m}.m4a`,
          "audio/mp4",
          200000,
          1,
          episodes - m + 1,
        ]
          .map(quote)
          .join(", ")});`,
      )
    }
  }
  lines.push("COMMIT;")
  return `${lines.join("\n")}\n`
}

if (import.meta.url === pathToFileURL(argv[1] ?? "").href) {
  const flag = (name, otherwise) => {
    const at = argv.indexOf(name)
    return at === -1 ? otherwise : argv[at + 1]
  }
  const out = flag("--out")
  const base = flag("--base")
  const shows = Number(flag("--shows", "40"))
  const episodes = Number(flag("--episodes", "60"))
  if (
    !out ||
    !base ||
    !(shows >= 1 && shows <= 64) ||
    !(episodes >= 1 && episodes <= 999)
  ) {
    console.error(
      "Say where the files go and who serves them: --out DIR --base URL [--shows 1-64] [--episodes 1-999]",
    )
    exit(2)
  }
  mkdirSync(out, { recursive: true })
  writeFileSync(
    join(out, "podcasts.sql"),
    librarySql({ shows, episodes, base, now: Date.now() }),
  )
  for (let n = 1; n <= shows; n++)
    writeFileSync(join(out, `show-${two(n)}.png`), cover(600, 600, colourOf(n)))
  writeFileSync(join(out, "tone.wav"), tones(24, 5))
  stdout.write(`Made ${shows} shows with ${episodes} episodes each.\n`)
}
