// What macOS wrote down when the app ended by itself on a simulator (see README.md).
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { setTimeout as wait } from "node:timers/promises"
import { pathToFileURL } from "node:url"

const REPORTS = "Library/Logs/DiagnosticReports"
const FRAMES = 14

/**
 * A crash report (.ips: a line with a header, then JSON) in a few lines: the reason, what the app
 * said last, and where it was. Null when it is about another program than the one with this pid.
 */
export function crashWords(text, pid) {
  const report = JSON.parse(text.slice(text.indexOf("\n") + 1))
  if (pid !== undefined && report.pid !== pid) return null
  const { exception, asi, usedImages, threads, faultingThread } = report
  const frames =
    report.lastExceptionBacktrace ?? threads?.[faultingThread]?.frames ?? []
  return [
    [exception?.type, exception?.signal, exception?.subtype]
      .filter(Boolean)
      .join(" "),
    ...Object.values(asi ?? {}).flat(),
    ...frames
      .slice(0, FRAMES)
      .map(
        ({ imageIndex, symbol, imageOffset }) =>
          `  ${usedImages?.[imageIndex]?.name ?? "?"}  ${symbol ?? imageOffset}`,
      ),
  ]
}

/** Waits for the report on the app with this pid, which takes macOS some seconds, and keeps it. */
export async function crashOf(pid, folder) {
  const from = join(homedir(), REPORTS)
  for (let tries = 0; tries < 20; tries += 1) {
    const newest = readdirSync(from)
      .filter((name) => /^Storyteller.*\.ips$/.test(name))
      .sort()
      .slice(-8)
    for (const name of newest) {
      const words = crashWords(readFileSync(join(from, name), "utf8"), pid)
      if (!words) continue
      mkdirSync(folder, { recursive: true })
      copyFileSync(join(from, name), join(folder, name))
      return words
    }
    await wait(500)
  }
  return ["There is no crash report."]
}

/** The reports of the last hours, whichever of its starts the app ended in. */
function crashesOf(hours) {
  const from = join(homedir(), REPORTS)
  return readdirSync(from)
    .filter((name) => /^Storyteller.*\.ips$/.test(name))
    .filter((name) => {
      const age = Date.now() - statSync(join(from, name)).mtimeMs
      return age < hours * 3_600_000
    })
    .sort()
    .map((name) => [
      name,
      ...crashWords(readFileSync(join(from, name), "utf8")),
    ])
}

// node look-crash.mjs HOURS (for duo-steps.sh)
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const found = crashesOf(Number(process.argv[2])).flat()
  if (found.length === 0) found.push("The app did not end by itself.")
  process.stdout.write(`${found.join("\n")}\n`)
}
