// Takes pictures of the app's pages on a simulator of its lane, quickly (see README.md). look.sh
// starts it; look-pages.mjs knows the words of an order.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, env, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { freePort } from "./free-port.mjs"
import { Library, serve } from "./look-library.mjs"
import { media } from "./look-media.mjs"
import { readOrder, TEXTS } from "./look-pages.mjs"
import {
  allowLinks,
  buildHands,
  dress,
  Hands,
  phoneOf,
  run,
  screenOf,
  simctl,
} from "./look-phone.mjs"
import { PHONE_POSITIONS, POSITIONS } from "./look-places.mjs"
import { Walk } from "./look-walk.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const {
  LOOK_APP: APP,
  LOOK_OUT: OUT,
  LOOK_SIM: LANE = "Storyteller look",
} = env
const PORT = await freePort(Number(env.LOOK_PORT ?? 8400))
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
const program = await took("look-sim", () => buildHands(HERE, CACHE))
const hands = new Hands(program, udid)
const served = join(CACHE, `look-served-${PORT}`)
const library = new Library({
  udid,
  app: id,
  made,
  served,
  base: `http://127.0.0.1:${PORT}`,
})
const walk = new Walk({
  udid,
  app: id,
  hands,
  places: order.phone === "duo" ? POSITIONS : PHONE_POSITIONS,
  screen: order.phone === "duo" ? null : screenOf(udid),
  order,
  out: OUT,
  pics: PICTURES,
  say,
})

/** The app from nothing, with its tables and with charts that name no real show. */
async function begin() {
  await took("the app from nothing", () => library.install(APP, true))
  await took("its first start", async () => {
    simctl("launch", udid, id)
    await library.tables()
    walk.end()
    library.charts()
  })
}

async function fill() {
  const ids = await took("the made-up library", () => library.fill())
  await took("start", () => walk.start())
  ids.lamp = await took("the read-aloud book", () => library.takeBook())
  await walk.step({ first: 500 })
  walk.end()
  library.keep(HERE, ids)
  return ids
}

const empty = order.pages.filter(({ kind }) => kind === "empty")
const full = order.pages.filter(({ kind }) => kind !== "empty")
walk.end()
// An app can only go into one half of the phone when it is open.
const first = order.at.find((name) => !walk.places[name].into) ?? "open"
await took(`the phone ${first}`, () => walk.moveTo(first))
let ids = order.fresh || empty.length > 0 ? null : library.kept(HERE)
serve(HERE, served, PORT)
if (ids)
  await took("the app, with the library that was there", () =>
    library.install(APP, false),
  )
else await begin()
if (empty.length > 0) {
  await took("start", () => walk.start())
  await walk.pass(empty, { playlist: "starter-new-releases" })
  walk.end()
}
if (full.length > 0) {
  ids ??= await fill()
  library.read(ids.lamp)
  await took("start", () => walk.start())
  // The Books mini player shows the book that was opened in the player since the app started.
  if (full.some(({ kind }) => kind === "books"))
    await took("the book in the player", async () => {
      await walk.go(`listen/${ids.lamp}?format=readaloud`, {
        first: 4000,
        quiet: 600,
      })
      await walk.ended("the book in the player")
    })
  await walk.pass(full, ids)
}
await walk.leaveHalf()
walk.end()
if (full.length > 0) library.keepColours()
await hands.end()

// --- What the run leaves behind ----------------------------------------------------------------
const report = {
  app: APP.split("/").at(-2),
  order: { ...order, pages: order.pages.map(({ name }) => name) },
  steps,
  starts: walk.starts,
  pictures: walk.pictures,
  problems: walk.problems,
}
writeFileSync(join(OUT, "look.json"), `${JSON.stringify(report, null, 1)}\n`)
run("tar", ["-cf", join(OUT, "pics.tar"), "-C", OUT, "pics"], {
  env: { ...env, COPYFILE_DISABLE: "1" },
})
const all = walk.pictures.map((picture) => picture.all).sort((a, b) => a - b)
const middle = ((all[all.length >> 1] ?? 0) / 1000).toFixed(1)
say(
  `${readdirSync(PICTURES).length} pictures. Half of them took less than ${middle} s.`,
)
for (const problem of walk.problems) say(`Look at this: ${problem}`)
exit(0)
