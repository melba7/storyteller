// Takes pictures of the app's pages on a simulator of its lane, quickly (see README.md). look.sh
// starts it; look-pages.mjs knows the words of an order.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, env, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { Library, serve } from "./look-library.mjs"
import { media } from "./look-media.mjs"
import {
  PHONE_POSITIONS,
  pictureName,
  POSITIONS,
  readOrder,
  stops,
  TEXTS,
  wayTo,
} from "./look-pages.mjs"
import {
  allowLinks,
  buildHands,
  dress,
  Hands,
  phoneOf,
  run,
  screenOf,
  simctl,
  until,
} from "./look-phone.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const {
  LOOK_APP: APP,
  LOOK_OUT: OUT,
  LOOK_SIM: LANE = "Storyteller look",
} = env
const PORT = Number(env.LOOK_PORT ?? 8400)
const CACHE = env.TMPDIR ?? "/tmp"
const PICTURES = join(OUT ?? CACHE, "pics")

const began = Date.now()
const say = (text) =>
  stdout.write(
    `${((Date.now() - began) / 1000).toFixed(1).padStart(6)} s  ${text}\n`,
  )
function stop(message) {
  stdout.write(`${message}\n`)
  exit(2)
}

/** Does a part of the preparation and writes down how long it took. */
const steps = []
async function took(what, work) {
  const from = Date.now()
  const result = await work()
  steps.push({ what, ms: Date.now() - from })
  say(`${what} (${((Date.now() - from) / 1000).toFixed(1)} s)`)
  return result
}

function orderOf(words) {
  try {
    return readOrder(words)
  } catch (error) {
    return stop(error.message)
  }
}
const order = orderOf(argv.slice(2))
if (!APP || !existsSync(join(APP, "Info.plist")))
  stop("Say which built app to look at: LOOK_APP=PATH")
if (!OUT) stop("Say where the pictures go: LOOK_OUT=FOLDER")
mkdirSync(PICTURES, { recursive: true })

// --- The phone and what is on it ---------------------------------------------------------------
const id = run("/usr/libexec/PlistBuddy", [
  "-c",
  "Print :CFBundleIdentifier",
  join(APP, "Info.plist"),
]).trim()
const made = await took("covers and sounds", () => media(HERE, CACHE))
const udid = await took("simulator", () => phoneOf(LANE, order.phone))
await took("letters", () => dress(udid, TEXTS[order.text], order.looks[0]))
allowLinks(udid, id)
const hands = new Hands(buildHands(HERE, CACHE), udid)
const served = join(CACHE, `look-served-${PORT}`)
const library = new Library({
  udid,
  app: id,
  made,
  served,
  base: `http://127.0.0.1:${PORT}`,
})
const places = order.phone === "duo" ? POSITIONS : PHONE_POSITIONS
const onlyScreen = order.phone === "duo" ? null : screenOf(udid)

let pid = 0
let position = null
let look = order.looks[0]
/** The page that is open, or null on the Books home of a start. */
let open = null
const problems = []

/** One step of look-sim, on the part of the phone that the app has in this position. */
const step = (more) => {
  const { screen = onlyScreen, part } = places[position]
  return hands.do({ screen, part, pid, limit: 12_000, ...more })
}

const running = () =>
  Number(
    /^(\d+)\s/m.exec(
      simctl("spawn", udid, "launchctl", "list")
        .split("\n")
        .find((line) => line.includes(id)) ?? "",
    )?.[1] ?? 0,
  )
function end() {
  try {
    simctl("terminate", udid, id)
  } catch {
    // It was not running.
  }
}

/**
 * Starts the app on Books home. By its icon it opens on New, with nothing under it, and a link to
 * Books home then puts that page on top, with a Back button that a listener never sees.
 */
async function start() {
  end()
  if (places[position].out) position = "open"
  simctl("openurl", udid, "storyteller:///?from=look")
  await until("The app's start", 30, () => (pid = running()) > 0)
  open = null
  await step({ first: 4000, quiet: 500 })
}

/** Folds and turns the phone, or takes the app into one half of it. The last step has `more`. */
async function moveTo(next, more) {
  const { hinge, turn, into } = places[next]
  const from = places[position] ?? {}
  if (from.out) await leaveHalf()
  position = into ? "open" : next
  const held = {
    ...(from.turn !== turn && { turn }),
    ...(from.hinge !== hinge && { hinge }),
  }
  if (!into) return step({ ...held, ...more })
  if (Object.keys(held).length > 0) await step(held)
  const { gap, error } = await step({ finger: into, quiet: 600 })
  if (!(gap > 0.85))
    throw new Error(`${next}: ${error ?? "the app did not go there"}`)
  position = next
  return more ? step(more) : null
}
async function leaveHalf() {
  const { out } = places[position]
  position = "open"
  await step({ finger: out, quiet: 600 })
}

// --- The walk ----------------------------------------------------------------------------------
const pictures = []

/** Opens a page from Books home, or changes the position or the look of the one that is open. */
async function arrive(next, ids, picture) {
  if (next.look !== look) {
    look = next.look
    if (next.opens || next.position !== position) await step({ look })
    else return step({ look, ...picture })
  }
  if (!next.opens)
    return next.position === position
      ? step(picture)
      : moveTo(next.position, picture)
  if (next.position !== position) await moveTo(next.position)
  const links = wayTo(next.page, ids, open)
  open = next.page
  let answer
  for (const [n, link] of links.entries()) {
    const last = n === links.length - 1
    answer = await step({
      open: `storyteller:///${link}`,
      ...(last ? picture : { first: 500, quiet: 150 }),
    })
  }
  return answer
}

async function lookAt(next, ids) {
  const name = pictureName(next.page.name, next.position, next.look)
  const from = Date.now()
  const answer = await arrive(next, ids, {
    jpg: join(PICTURES, `${name}.jpg`),
    scale: order.scale,
    ...(order.prove && { prove: 1500 }),
  })
  const ms = Date.now() - from
  pictures.push({
    page: next.page.name,
    position: next.position,
    look: next.look,
    all: ms,
    ...answer,
  })
  const wrong = [
    answer.error,
    answer.still === false && "it never stood still",
    answer.late > 15 && `it changed later (${answer.late} points)`,
    next.opens &&
      answer.first === null &&
      next.page.links.length > 0 &&
      "its link changed nothing",
  ].filter(Boolean)
  if (wrong.length > 0) problems.push(`${name}: ${wrong.join(", ")}`)
  say(`${name} (${(ms / 1000).toFixed(1)} s) ${wrong.join(", ")}`)
}

async function walk(pages, ids) {
  const closed = new Set()
  for (const next of stops(pages, order.at, order.looks)) {
    if (closed.has(next.position)) continue
    try {
      await lookAt(next, ids)
    } catch (error) {
      // Without Split View the rest of its round would show the whole screen under a wrong name.
      if (!places[next.position].into) throw error
      closed.add(next.position)
      problems.push(error.message)
    }
    try {
      process.kill(pid, 0)
    } catch {
      problems.push(`${next.page.name}: the app ended by itself`)
      await start()
    }
  }
}

/** The app from nothing, with its tables and with charts that name no real show. */
async function begin() {
  await took("the app from nothing", () => library.install(APP, true))
  await took("its first start", async () => {
    simctl("launch", udid, id)
    await library.tables()
    end()
    library.charts()
  })
}

async function fill() {
  const ids = await took("the made-up library", () => library.fill())
  await took("start", start)
  ids.lamp = await took("the read-aloud book", () => library.takeBook())
  await step({ first: 500 })
  end()
  library.read(ids.lamp)
  library.keep(HERE, ids)
  return ids
}

const empty = order.pages.filter(({ kind }) => kind === "empty")
const full = order.pages.filter(({ kind }) => kind !== "empty")
end()
// An app can only go into one half of the phone when it is open.
await moveTo(order.at.find((name) => !places[name].into) ?? "open")
let ids = order.fresh || empty.length > 0 ? null : library.kept(HERE)
serve(HERE, served, PORT)
if (ids)
  await took("the app, with the library that was there", () =>
    library.install(APP, false),
  )
else await begin()
if (empty.length > 0) {
  await took("start", start)
  await walk(empty, { playlist: "starter-new-releases" })
  end()
}
if (full.length > 0) {
  ids ??= await fill()
  await took("start", start)
  // The Books mini player shows the book that was opened in the player since the app started, and
  // the reader draws a book's highlights only when it opens it for the second time.
  if (full.some(({ kind }) => kind === "books")) {
    for (const page of ["listen", "read"])
      await took(`the book on the page ${page}`, () =>
        step({
          open: `storyteller:///${page}/${ids.lamp}?format=readaloud`,
          first: 4000,
          quiet: 600,
        }),
      )
  }
  await walk(full, ids)
}
if (places[position].out) await leaveHalf()
end()
if (full.length > 0) library.keepColours()
await hands.end()

// --- What the run leaves behind ----------------------------------------------------------------
const report = {
  app: APP.split("/").at(-2),
  order: { ...order, pages: order.pages.map(({ name }) => name) },
  steps,
  pictures,
  problems,
}
writeFileSync(join(OUT, "look.json"), `${JSON.stringify(report, null, 1)}\n`)
run("tar", ["-cf", join(OUT, "pics.tar"), "-C", OUT, "pics"], {
  env: { ...env, COPYFILE_DISABLE: "1" },
})
const all = pictures.map((picture) => picture.all).sort((a, b) => a - b)
say(
  `${readdirSync(PICTURES).length} pictures. Half of them took less than ${(all[all.length >> 1] / 1000).toFixed(1)} s.`,
)
for (const problem of problems) say(`Look at this: ${problem}`)
exit(0)
