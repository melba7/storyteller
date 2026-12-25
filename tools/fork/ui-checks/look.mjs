// Takes pictures of the app's pages on a simulator of its lane, quickly (see README.md). look.sh
// starts it; look-pages.mjs knows the words of an order.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { argv, env, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { crashOf } from "./look-crash.mjs"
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
/**
 * iOS takes away the line at the bottom of the screen some seconds after a fold: about 250 points of
 * look-sim. A page that has changed by no more than that is right.
 */
const LINE = 300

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

/** Opens the page if it is not open yet, in this position and look, and takes its picture. */
async function arrive({ page, position: place, look: dress }, ids, picture) {
  const opens = open !== page
  const moves = place !== position
  if (dress !== look) {
    look = dress
    if (!opens && !moves) return step({ look, ...picture })
    await step({ look })
  }
  if (!opens) return moves ? moveTo(place, picture) : step(picture)
  if (moves) await moveTo(place)
  const links = wayTo(page, ids, open)
  open = page
  for (const link of links.slice(0, -1))
    await step({ open: `storyteller:///${link}`, first: 500, quiet: 150 })
  const answer = await step({
    open: `storyteller:///${links.at(-1)}`,
    ...picture,
  })
  const same = answer.first === null && page.links.length > 0
  return { ...answer, ...(same && { same }) }
}

/** Takes one picture and writes down what looked wrong. False when the app ended by itself. */
async function lookAt(next, ids) {
  const name = pictureName(next.page.name, next.position, next.look)
  const file = join(PICTURES, `${name}.jpg`)
  const from = Date.now()
  const answer = await arrive(next, ids, {
    jpg: file,
    scale: order.scale,
    ...(order.prove && { prove: 1500 }),
  })
  const ms = Date.now() - from
  if (await ended(name)) {
    rmSync(file, { force: true })
    return false
  }
  const { page, position: at, look: dress } = next
  pictures.push({
    page: page.name,
    position: at,
    look: dress,
    all: ms,
    ...answer,
  })
  const wrong = [
    answer.error,
    answer.still === false && "it never stood still",
    answer.late > LINE && `it changed later (${answer.late} points)`,
    answer.same && "its link changed nothing",
  ].filter(Boolean)
  if (wrong.length > 0) problems.push(`${name}: ${wrong.join(", ")}`)
  say(`${name} (${(ms / 1000).toFixed(1)} s) ${wrong.join(", ")}`)
  return true
}

/** Whether the app has ended by itself. Then it says why, and starts the app again. */
async function ended(during) {
  try {
    process.kill(pid, 0)
    return false
  } catch {
    problems.push(`${during}: the app ended by itself`)
  }
  say(`${during}: the app ended by itself.`)
  for (const line of await crashOf(pid, join(OUT, "crashes"))) say(`  ${line}`)
  await hands.do({ flush: true })
  await start()
  return true
}

async function walk(pages, ids) {
  // Halves of the screen that the app does not go into, and pages that end it every time.
  const left = new Set()
  for (const next of stops(pages, order.at, order.looks)) {
    if (left.has(next.position) || left.has(next.page.name)) continue
    try {
      if (!((await lookAt(next, ids)) || (await lookAt(next, ids))))
        left.add(next.page.name)
    } catch (error) {
      // Without Split View the rest of its round would show the whole screen under a wrong name.
      if (!places[next.position].into) throw error
      left.add(next.position)
      problems.push(error.message)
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
      await took(`the book on the page ${page}`, async () => {
        await step({
          open: `storyteller:///${page}/${ids.lamp}?format=readaloud`,
          first: 4000,
          quiet: 600,
        })
        await ended(page)
      })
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
const middle = ((all[all.length >> 1] ?? 0) / 1000).toFixed(1)
say(
  `${readdirSync(PICTURES).length} pictures. Half of them took less than ${middle} s.`,
)
for (const problem of problems) say(`Look at this: ${problem}`)
exit(0)
