// Reads what start-turns.sh wrote down: for every build when each part of the start was reached,
// counted from the moment in which the app was asked to start, as the median of its turns.
//
//   node start-turns.mjs MARKS.txt FILMS LABEL...    a line of MARKS.txt is "LABEL TURN FROM JSON",
//                                                    FILMS has the read films, "LABEL.TURN.txt"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { argv, stdout } from "node:process"
import { pathToFileURL } from "node:url"

import { median, parse, settleFromChange } from "./speed-read.mjs"

/** One start: its build, and the milliseconds from the launch to each mark, in their order. */
export function readStart(line) {
  const [label, turn, from, ...rest] = line.trim().split(" ")
  const text = rest.join(" ")
  if (!text.startsWith("{")) return { label, turn, at: null }
  const { marks, ...native } = JSON.parse(text)
  const at = {}
  for (const [name, time] of [...Object.entries(native), ...marks])
    if (time != null && !(name in at)) at[name] = time - Number(from)
  return { label, turn, at }
}

/** The medians of all marks of a build, in the order in which they were reached. */
export function summary(starts) {
  const names = new Set(starts.flatMap(({ at }) => Object.keys(at ?? {})))
  return [...names]
    .map((name) => ({
      name,
      ...median(starts.map(({ at }) => at?.[name] ?? Number.NaN)),
    }))
    .sort((a, b) => a.median - b.median)
}

function main([file, films, ...labels]) {
  const starts = readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map(readStart)
  for (const label of labels) {
    const mine = starts.filter((one) => one.label === label)
    stdout.write(`${label}: ${mine.filter((one) => one.at).length} starts\n`)
    let before = 0
    for (const { name, median: middle, lowest, highest } of summary(mine)) {
      stdout.write(
        `  ${name.padEnd(16)} ${String(middle).padStart(6)}  +${String(middle - before).padEnd(5)} (${lowest} to ${highest})\n`,
      )
      before = middle
    }
    if (!existsSync(films)) continue
    const seen = readdirSync(films)
      .filter((name) => name.startsWith(`${label}.`) && name.endsWith(".txt"))
      .map((name) =>
        settleFromChange(parse(readFileSync(join(films, name), "utf8"))),
      )
    for (const field of ["page", "still"]) {
      const found = median(seen.map((one) => one[field] ?? Number.NaN))
      if (found)
        stdout.write(
          `  film, ${field.padEnd(10)} ${String(found.median).padStart(6)}        (${found.lowest} to ${found.highest}) n=${seen.length}\n`,
        )
    }
  }
}

if (import.meta.url === pathToFileURL(argv[1] ?? "").href) main(argv.slice(2))
