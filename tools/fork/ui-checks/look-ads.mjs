// What look.sh's made-up phone knows about ads (see README.md): the marks in its downloads, the last
// skips and what came of them, the count for each show, and what the Mac taught it.

const HOUR = 3_600_000
const DAY = 24 * HOUR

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

/** The marks of a copy that the Mac prepared: the app shows those as they are. */
export function adMarks(seconds, count, sha256) {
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

/** The last skips in these episodes, newest first: most were right, one in ten was taken back. */
export function skips(ids, now) {
  const outcomes =
    "kept kept kept undone kept trimmed kept kept maybeMissed kept".split(" ")
  return Array.from({ length: 34 }, (_, n) => {
    const { episode, show } = ids[n % ids.length]
    const outcome = outcomes[n % outcomes.length]
    return JSON.stringify({
      time: (now - n * 7 * HOUR) / 1000,
      episode,
      show,
      start: 90 + n * 11,
      end: 150 + n * 12,
      kind: "ad",
      confidence: n % 4 === 0 ? "unsure" : "sure",
      outcome,
      ...(outcome === "trimmed" && { outcomeSeconds: 6 }),
    })
  })
}

/** For each show: ads skipped, skips taken back, skips cut shorter, ads marked as missed. */
const COUNTS =
  "noon 312 2 1 1,harbour 164 3 1 2,tea 148 5 2 4,overtime 141 1 0 3,algorithm 96 0 1 0,ledger 88 2 1 1,bread 71 0 0 0,landing 54 1 1 2,bridge 38 1 0 0,odd 35 0 1 0,quiet 29 2 0 0,paint 17 0 0 1,trail 8 0 1 0,long 3 0 0 0".split(
    ",",
  )

/** All that is counted since the phone began to skip, by show. `idOf` gives a show's id. */
export const tally = (now, idOf) => ({
  since: now - 260 * DAY,
  shows: Object.fromEntries(
    COUNTS.map((line) => {
      const [file, ...counts] = line.split(" ")
      const [skipped, undone, trimmed, missed] = counts.map(Number)
      const seconds = (skipped - undone) * 65
      return [idOf(file), { skipped, undone, trimmed, missed, seconds }]
    }),
  ),
})

/** What came from the Mac: how good its small model is, and how some shows usually start. */
export function taught(now, idOf) {
  const heldOut = { anyAd: { precision: 0.94, recall: 0.88 } }
  const habits = COUNTS.map((line, n) => ({
    id: idOf(line.split(" ")[0]),
    episodes: 6 + n,
    opensWithAd: n % 3 ? 5 + n : 0,
    ...(n % 3 && { openingEnds: 62 + n }),
  }))
  const installedAt = now - 3 * DAY
  const files = {
    "ad-model.json": {
      trained: { writtenAt: installedAt, episodes: 214, heldOut },
    },
    "show-habits.json": { version: 1, shows: habits },
  }
  const state = Object.fromEntries(
    Object.keys(files).map((name) => [name, { sha256: name, installedAt }]),
  )
  return { ...files, "state.json": { files: state } }
}

/** The phone's last exchange with the Mac, as macExchange.ts keeps it. */
export const exchange = (now) => ({
  at: now - 5 * HOUR,
  came: { files: 2, marks: 8, copies: 3 },
  went: { list: true, notes: true, diary: true },
})
