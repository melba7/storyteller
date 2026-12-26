// Reads the films of speed-turns.sh: for every step of every app how long nothing moved after the
// finger came down, and when the page was there and stood still.
//
//   node speed-turns.mjs DIR LABEL...    DIR has the read films, called "LABEL.TURN.STEP.txt", and
//                                        "STEP.names" with the names of the touches of that step
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { argv, stdout } from "node:process"
import { pathToFileURL } from "node:url"

import { median, parse, parts, settle } from "./speed-read.mjs"

/** A page that comes changes more of the screen than a button that dims or a mark that blinks. */
export const COMES = 0.05

/** Milliseconds from the touch until something large moved; null when nothing did. */
export function begins(part) {
  const from = part[0]?.t ?? 0
  const frame = part.find((one) => one.changed > COMES)
  return frame ? Math.round((frame.t - from) * 1000) : null
}

/** What each touch of a film did, by the touch's name: the names come round in the same order. */
export function byName(frames, names) {
  const found = Object.fromEntries(names.map((name) => [name, []]))
  parts(frames).forEach((part, index) => {
    const { page, still } = settle(part)
    found[names[index % names.length]].push({
      begins: begins(part),
      page,
      still,
    })
  })
  return found
}

/** "begins   410 (380 to 455)" */
export function say(field, all) {
  const found = median(all.map((one) => one[field] ?? Number.NaN))
  return found
    ? `${field} ${String(found.median).padStart(5)} (${found.lowest} to ${found.highest})`
    : `${field} none`
}

function main([dir, ...labels]) {
  const files = readdirSync(dir)
  const steps = files
    .filter((file) => file.endsWith(".names"))
    .map((file) => file.slice(0, -".names".length))
  for (const step of steps) {
    const names = readFileSync(join(dir, `${step}.names`), "utf8")
      .trim()
      .split(/\s+/)
    for (const name of names) {
      for (const label of labels) {
        const all = files
          .filter(
            (file) =>
              file.startsWith(`${label}.`) && file.endsWith(`.${step}.txt`),
          )
          .flatMap(
            (file) =>
              byName(parse(readFileSync(join(dir, file), "utf8")), names)[name],
          )
        const fields = ["begins", "page", "still"].map((field) =>
          say(field, all).padEnd(28),
        )
        stdout.write(
          `${name.padEnd(20)} ${label.padEnd(10)} ${fields.join(" ")} n=${all.length}\n`,
        )
      }
    }
  }
}

if (import.meta.url === pathToFileURL(argv[1] ?? "").href) main(argv.slice(2))
