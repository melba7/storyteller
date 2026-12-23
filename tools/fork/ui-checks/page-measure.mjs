#!/usr/bin/env node
// Measures the pages of the picture tour: what can be tapped but is too small, has no name for
// VoiceOver, lies half under another button or reaches past the screen's edge. A picture does not
// show the first two. Maestro's runner in the simulator answers the same question it gets for
// every step of a flow: what is on the screen, and where.
//
//   node page-measure.mjs record DIR APP_ID   asks while a tour runs, until it is ended
//   node page-measure.mjs report DIR          prints what the saved pages say
//
// It is for eyes, like the pictures: a small link in a line of text is fine, a small button is not.
// React Native's `hitSlop` does not show in the numbers, so look at the code before a fix.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

/** Apple's least size for what a finger has to hit, in points. */
const LEAST = 44

/** XCUIElement.ElementType: what can be tapped, and the parts of the screen that are iOS's own. */
const TAPPED = new Map([
  [9, "button"],
  [10, "choice"],
  [12, "tick box"],
  [33, "slider"],
  [40, "switch"],
  [41, "switch"],
  [42, "link"],
  [45, "search field"],
  [49, "field"],
  [50, "field"],
])
const WINDOW = 4
const NOT_OURS = new Set([19, 21, 22, 24, 25, 58]) // keyboard, bars, status bar, web page
const SCROLLS = new Set([26, 32, 46])

/** The port of Maestro's runner, which its log names once it listens. */
export function runnerPort(log) {
  const all = [...log.matchAll(/starting server 127\.0\.0\.1:(\d+)/g)]
  return all.length > 0 ? Number(all[all.length - 1][1]) : null
}

const box = ({ frame }) => ({
  x: frame.X,
  y: frame.Y,
  w: frame.Width,
  h: frame.Height,
})
const inside = (a, b) =>
  a.x >= b.x - 1 &&
  a.y >= b.y - 1 &&
  a.x + a.w <= b.x + b.w + 1 &&
  a.y + a.h <= b.y + b.h + 1
const shared = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** Everything that can be tapped and is on the screen, outside iOS's own bars and keyboard. */
export function tappedOn(tree) {
  let screen = null
  const found = []
  const visit = (element, sideways, clip) => {
    if (NOT_OURS.has(element.elementType)) return
    const at = box(element)
    if (element.elementType === WINDOW && at.w > 0) screen ??= at
    const children = element.children ?? []
    let within = clip
    let across = sideways
    if (SCROLLS.has(element.elementType)) {
      within = clip && shared(clip, at) > 0 ? cut(clip, at) : at
      across ||= children.some((child) => reach(child) > at.x + at.w + 1)
    }
    const kind = TAPPED.get(element.elementType)
    if (kind && at.w > 0 && at.h > 0) {
      const seen = clip ? shared(at, clip) : at.w * at.h
      if (seen > 0) {
        const name = element.label || element.value || element.title || ""
        found.push({ kind, name, at, sideways, whole: seen >= at.w * at.h - 1 })
      }
    }
    for (const child of children) visit(child, across, within)
  }
  visit(tree, false, null)
  if (!screen) return { screen: null, found: [] }
  return { screen, found: found.filter(({ at }) => shared(at, screen) > 0) }
}

const cut = (a, b) => {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  return {
    x,
    y,
    w: Math.min(a.x + a.w, b.x + b.w) - x,
    h: Math.min(a.y + a.h, b.y + b.h) - y,
  }
}
const reach = (element) =>
  Math.max(
    element.frame.X + element.frame.Width,
    ...(element.children ?? []).map(reach),
  )

const size = ({ w, h }) => `${Math.round(w)} x ${Math.round(h)}`
const place = ({ x, y }) => `at ${Math.round(x)}, ${Math.round(y)}`

/** What is wrong with a page, one line each. */
export function problemsOn(tree) {
  const { screen, found } = tappedOn(tree)
  const lines = []
  for (const { kind, name, at, sideways, whole } of found) {
    if (!name) lines.push(`no name: a ${kind}, ${size(at)} ${place(at)}`)
    if (whole && (at.w < LEAST - 0.5 || at.h < LEAST - 0.5)) {
      lines.push(`small: ${kind} "${name}", ${size(at)}`)
    }
    if (
      !sideways &&
      (at.x < screen.x - 1 || at.x + at.w > screen.x + screen.w + 1)
    ) {
      lines.push(`past the edge: ${kind} "${name}", ${size(at)} ${place(at)}`)
    }
  }
  found.forEach((one, index) => {
    for (const other of found.slice(index + 1)) {
      if (inside(one.at, other.at) || inside(other.at, one.at)) continue
      const least = Math.min(one.at.w * one.at.h, other.at.w * other.at.h)
      if (shared(one.at, other.at) > least * 0.15) {
        lines.push(`over each other: "${one.name}" and "${other.name}"`)
      }
    }
  })
  return lines
}

/** The runner's log that was written last: a flow starts a runner of its own. */
function newestLog(dir) {
  const logs = readdirSync(dir, { withFileTypes: true })
    .filter((flow) => flow.isDirectory())
    .flatMap((flow) =>
      readdirSync(join(dir, flow.name), { withFileTypes: true })
        .filter((run) => run.isDirectory())
        .flatMap((run) =>
          readdirSync(join(dir, flow.name, run.name))
            .filter((file) => /^xctest_runner_.*\.log$/.test(file))
            .map((file) => ({
              flow: flow.name,
              path: join(dir, flow.name, run.name, file),
            })),
        ),
    )
    .map((log) => ({ ...log, at: statSync(log.path).mtimeMs }))
    .sort((a, b) => b.at - a.at)
  return logs[0] ?? null
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

/** Saves every page that stands still for two looks, once. */
async function record(dir, appId) {
  const out = join(dir, "measured")
  mkdirSync(out, { recursive: true })
  const saved = new Set()
  let last = ""
  for (let number = 0; ;) {
    await wait(1500)
    try {
      const log = newestLog(dir)
      const port = log && runnerPort(readFileSync(log.path, "utf8"))
      if (!port) continue
      const answer = await fetch(`http://127.0.0.1:${port}/viewHierarchy`, {
        method: "POST",
        body: JSON.stringify({
          appIds: [appId],
          excludeKeyboardElements: true,
        }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!answer.ok) continue
      const { axElement } = await answer.json()
      const { found } = tappedOn(axElement)
      const page = JSON.stringify(found)
      if (found.length > 0 && page === last && !saved.has(page)) {
        saved.add(page)
        const name = `${log.flow}-${String(number++).padStart(3, "0")}.json`
        writeFileSync(join(out, name), JSON.stringify(axElement))
      }
      last = page
    } catch {
      // Between two flows nobody answers.
    }
  }
}

/** Each problem once, with the pages it was seen on. */
function report(dir) {
  const out = join(dir, "measured")
  const pages = existsSync(out) ? readdirSync(out).sort() : []
  const seen = new Map()
  for (const page of pages) {
    const tree = JSON.parse(readFileSync(join(out, page), "utf8"))
    for (const line of new Set(problemsOn(tree))) {
      seen.set(line, [...(seen.get(line) ?? []), page.replace(".json", "")])
    }
  }
  process.stdout.write(`${pages.length} pages measured\n`)
  for (const [line, where] of [...seen].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const more = where.length > 1 ? ` and ${where.length - 1} more` : ""
    process.stdout.write(`${line}  (${where[0]}${more})\n`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [, , what, dir, appId] = process.argv
  if (what === "record" && dir && appId) await record(dir, appId)
  else if (what === "report" && dir) report(dir)
  else {
    process.stderr.write("page-measure.mjs record DIR APP_ID | report DIR\n")
    process.exitCode = 2
  }
}
