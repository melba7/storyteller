// Gives every downloaded episode of the simulator made-up ad marks (see tour.sh and README.md), so
// the picture tour can look at a skipped ad, its Undo and the question about a stretch the phone is
// not sure of. A simulator cannot find ads by itself: it has no speech recognition.
//
//   node tour-ads.mjs DOWNLOADS
//
// DOWNLOADS is the app's folder with `<episode>/<sha256>.<ext>` for each download. The marks go
// beside the sound as `<sha256>.ads.apple-on-device.json` (AdsStore.swift).
import { existsSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { argv, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

const DETECTOR = "apple-on-device"

const mark = (
  start,
  end,
  kind,
  advertiser,
  firstWords,
  confidence = "sure",
) => ({
  start,
  end,
  kind,
  advertiser,
  firstWords,
  confidence,
})

/**
 * The marks for one sound of four minutes: three to skip, one to ask about. They are the marks of
 * a copy the Mac prepared: the app shows those as they are, also where it can't look for ads.
 */
export function adsFile(sha256) {
  return {
    version: 1,
    sha256,
    detector: DETECTOR,
    detectorVersion: "prepared",
    prepared: true,
    osVersion: "",
    duration: 240,
    ads: [
      mark(
        12,
        37,
        "ad",
        "Gull Paint",
        "This part of the show is paid for by Gull Paint, the paint that stays where you put it, in every weather there is.",
      ),
      mark(
        76,
        98,
        "ownPlug",
        "",
        "If you like the show, you can buy us a tin.",
      ),
      mark(
        150,
        171,
        "promo",
        "The Society for the Careful Observation of Coastal Infrastructure",
        "Next week on our other show",
        "unsure",
      ),
    ],
    undone: [],
    asks: [
      mark(46, 66, "ad", "", "And while we are waiting for the boat", "guess"),
    ],
  }
}

/** Writes the marks beside every downloaded sound and returns how many there were. */
export function markDownloads(root) {
  if (!existsSync(root)) return 0
  let count = 0
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue
    const folder = join(root, entry.name)
    for (const name of readdirSync(folder)) {
      const sha256 = /^([0-9a-f]{64})\.(m4a|mp3)$/.exec(name)?.[1]
      if (!sha256) continue
      writeFileSync(
        join(folder, `${sha256}.ads.${DETECTOR}.json`),
        JSON.stringify(adsFile(sha256)),
      )
      count += 1
    }
  }
  return count
}

if (argv[1] === fileURLToPath(import.meta.url)) {
  if (!argv[2]) {
    console.error("Say where the downloads are.")
    exit(2)
  }
  const count = markDownloads(argv[2])
  stdout.write(`Marked made-up ads in ${count} downloaded episode(s).\n`)
  if (count === 0) exit(1)
}
