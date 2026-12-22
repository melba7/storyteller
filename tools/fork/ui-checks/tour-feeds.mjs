// Makes the podcasts the picture tour looks at (see tour.sh and README.md): two feeds with their
// pictures, one sound, chapters and a transcript. Everything is made at run time, on the Mac, and
// none of it is ever committed. tour-server.mjs serves them to the simulator.
//
//   node tour-feeds.mjs --out DIR --base http://127.0.0.1:PORT
//
// tour.sh turns DIR/tone.wav into the M4A that every episode plays.
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { argv, exit } from "node:process"

import { cover, tones } from "./made-media.mjs"

const flag = (name) => {
  const at = argv.indexOf(name)
  return at === -1 ? undefined : argv[at + 1]
}
const out = flag("--out")
const base = flag("--base")
if (!out || !base) {
  console.error(
    "Say where the files go and who serves them: --out DIR --base URL",
  )
  exit(2)
}
mkdirSync(out, { recursive: true })

/** The sound of every episode, in seconds: long enough to look at a player that plays. */
const SECONDS = 240

const xml = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")

const NOTES = `<p>The boat was due on Tuesday. It is Friday, and the harbour master has started to count the tins.</p>
<p>In this one:</p>
<ul><li>02:10 What the ice sounds like at night</li><li>03:05 A letter nobody signed</li></ul>
<p>Read more at <a href="https://example.com/harbour">example.com/harbour</a> or write to us. Nothing here is real: the show is made for checking the app.</p>`

const shows = [
  {
    file: "harbour",
    title: "The Harbour Log",
    author: "Gull Point Radio",
    categories: ["Society & Culture", "Documentary"],
    colour: [40, 96, 140],
    description:
      "Every week, one small thing that happened at the edge of the sea, told by the people who saw it. Recorded in a shed with a good stove and a bad window, by three people who disagree about the weather, the boats and what counts as a small thing.",
    extra: `<podcast:funding url="https://example.com/support">Buy us a tin of paint</podcast:funding>
<podcast:person role="host">Ada Winterbourne</podcast:person>`,
    episodes: [
      {
        title: "The boat that did not come",
        hours: 5,
        chapters: true,
        transcript: true,
        season: 3,
        number: 4,
      },
      {
        title:
          "Forty-one steps, or forty-two: how two people who climb the same stairs every day can never agree on a number",
        hours: 30,
        season: 3,
        number: 3,
      },
      { title: "Tar", hours: 80, seconds: 5400, season: 3, number: 2 },
      {
        title: "What the ice said",
        days: 9,
        seconds: 2712,
        season: 3,
        number: 1,
      },
      { title: "Bonus: the goat speaks", days: 16, seconds: 58, notes: "" },
      {
        title: "A light in the wrong window",
        days: 40,
        seconds: 3340,
        season: 2,
        number: 2,
      },
      {
        title: "The year the maps were wrong",
        days: 71,
        seconds: 12180,
        season: 2,
        number: 1,
      },
    ],
  },
  {
    file: "long",
    title:
      "Everything You Never Asked About Lighthouses, Ferries, Fog Signals and the People Who Love Them",
    author:
      "The Society for the Careful Observation of Coastal Infrastructure and Friends",
    categories: ["Science", "Religion & Spirituality"],
    colour: [176, 74, 60],
    description: "Facts.",
    extra: "",
    episodes: [
      { title: "Fog signals, part one", hours: 2, seconds: 1980 },
      { title: "Fog signals, part two", days: 7, seconds: 2010 },
    ],
  },
]

const now = Date.now()
for (const show of shows) {
  writeFileSync(join(out, `${show.file}.png`), cover(900, 900, show.colour))
  const items = show.episodes.map((episode, index) => {
    const link = `${base}/${show.file}-${index}`
    const age = ((episode.days ?? 0) * 24 + (episode.hours ?? 0)) * 3_600_000
    return `<item>
<title>${xml(episode.title)}</title>
<guid isPermaLink="false">${show.file}-${index}</guid>
<pubDate>${new Date(now - age).toUTCString()}</pubDate>
<description>${xml(episode.notes ?? NOTES)}</description>
<itunes:duration>${episode.seconds ?? SECONDS}</itunes:duration>
${episode.season ? `<itunes:season>${episode.season}</itunes:season><itunes:episode>${episode.number}</itunes:episode>` : ""}
${episode.chapters ? `<podcast:chapters url="${base}/chapters.json" type="application/json+chapters"/>` : ""}
${episode.transcript ? `<podcast:transcript url="${base}/transcript.vtt" type="text/vtt"/>` : ""}
<enclosure url="${link}.m4a" length="1000000" type="audio/x-m4a"/>
</item>`
  })
  writeFileSync(
    join(out, `${show.file}.xml`),
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0">
<channel>
<title>${xml(show.title)}</title>
<link>https://example.com/${show.file}</link>
<description>${xml(show.description)}</description>
<language>en</language>
<itunes:author>${xml(show.author)}</itunes:author>
<itunes:image href="${base}/${show.file}.png"/>
${show.categories.map((name) => `<itunes:category text="${xml(name)}"/>`).join("\n")}
${show.extra}
${items.join("\n")}
</channel>
</rss>
`,
  )
}

writeFileSync(
  join(out, "chapters.json"),
  JSON.stringify({
    version: "1.2.0",
    chapters: [
      { startTime: 0, title: "The empty mooring" },
      {
        startTime: 60,
        title: "What the harbour master counted, and why he counted it twice",
      },
      { startTime: 130, title: "The ice at night" },
      { startTime: 185, title: "A letter nobody signed" },
    ],
  }),
)

const LINES = [
  "The boat was due on Tuesday, and nobody said so out loud until Thursday.",
  "I counted the tins, and then I counted them again.",
  "You can hear the ice before you see it. It talks at night.",
  "My mother used to say that a harbour is a kind of patience.",
  "There were ninety tins. Then there were eighty-eight.",
  "Somebody had left a letter on the step, under a stone.",
]
const clock = (seconds) =>
  `00:${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}.000`
writeFileSync(
  join(out, "transcript.vtt"),
  `WEBVTT\n\n${Array.from(
    { length: SECONDS / 5 },
    (_, n) =>
      `${clock(n * 5)} --> ${clock(n * 5 + 5)}\n<v ${n % 3 === 1 ? "Peder" : "Ada"}>${LINES[n % LINES.length]}\n`,
  ).join("\n")}`,
)
writeFileSync(join(out, "tone.wav"), tones(SECONDS / 5, 5))
