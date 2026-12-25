// What both players do under a finger (see README.md), with a picture after each touch. It fills the
// app the way look.sh does. The finger reaches only the open iPhone Duo's glass, so all touches are
// there, and the phone is folded in between. Its parts, by name:
//
//   podcast  the menu, the queue with a row swiped away and the notice about it, the queue through a
//            fold, the menus of the speed and the sleep timer, the note of a jump, and a chapter
//            held and skipped.
//   book     the menu, the chapters through a fold, the menus of the speed and the sleep timer.
//   mini     the mini player held.
import { existsSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, env, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { freePort } from "./free-port.mjs"
import { Library, serve } from "./look-library.mjs"
import { media } from "./look-media.mjs"
import { PAGES, wayTo } from "./look-pages.mjs"
import {
  Hands,
  allowLinks,
  buildHands,
  dress,
  phoneOf,
  run,
  simctl,
} from "./look-phone.mjs"
import { POSITIONS } from "./look-places.mjs"
import { Walk } from "./look-walk.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const {
  LOOK_APP: APP,
  LOOK_OUT: OUT,
  LOOK_SIM: LANE = "Storyteller look",
} = env
if (!APP || !OUT || !existsSync(join(APP, "Info.plist"))) {
  stdout.write("Say LOOK_APP=PATH and LOOK_OUT=FOLDER\n")
  exit(2)
}
const parts = argv.length > 2 ? argv.slice(2) : ["podcast", "book", "mini"]
const PORT = await freePort(Number(env.LOOK_PORT ?? 8400))
const CACHE = env.TMPDIR ?? "/tmp"
const PICTURES = join(OUT, "pics")
mkdirSync(PICTURES, { recursive: true })
const began = Date.now()
const say = (text) =>
  stdout.write(`${((Date.now() - began) / 1000).toFixed(1)} s  ${text}\n`)

const id = run("/usr/libexec/PlistBuddy", [
  "-c",
  "Print :CFBundleIdentifier",
  join(APP, "Info.plist"),
]).trim()
const made = await media(HERE, CACHE)
const udid = phoneOf(LANE, "duo")
dress(udid, { bold: true, size: "extra-large" }, "dark")
allowLinks(udid, id)
const hands = new Hands(buildHands(HERE, CACHE), udid)
const served = join(CACHE, `look-served-${PORT}`)
const base = `http://127.0.0.1:${PORT}`
const library = new Library({ udid, app: id, made, served, base })
const walk = new Walk({
  udid,
  app: id,
  hands,
  places: POSITIONS,
  screen: null,
  order: { looks: ["dark"], scale: 0.5 },
  out: OUT,
  pics: PICTURES,
  say,
})

let count = 0
/** Does `more` (a finger, a link) and takes a picture of what is there then. */
async function picture(name, more = {}) {
  count += 1
  const file = `${String(count).padStart(2, "0")}-${name}`
  const jpg = join(PICTURES, `${file}.jpg`)
  const step = { jpg, scale: 0.5, quiet: 700, ...more }
  const { position, ...rest } = step
  await (position ? walk.moveTo(position, rest) : walk.step(rest))
  if (!(await walk.ended(file))) say(file)
}
const finger = (...path) => ({ finger: { edge: 0, path } })
const tap = (x, y) => finger([x, y, 0], [x, y, 0.08])
const hold = (x, y) => finger([x, y, 0], [x, y, 1])
const swipe = (x, y, toX, toY = y) => finger([x, y, 0], [toX, toY, 0.25])

walk.end()
await walk.moveTo("open")
let ids = library.kept(HERE)
serve(HERE, served, PORT)
if (ids) library.install(APP, false)
else {
  library.install(APP, true)
  simctl("launch", udid, id)
  await library.tables()
  walk.end()
  library.charts()
  ids = library.fill()
  await walk.start()
  ids.lamp = await library.takeBook()
  walk.end()
  library.keep(HERE, ids)
}

/** Starts the app afresh on the open phone and opens a page of look-pages.mjs in it. */
async function open(name) {
  walk.end()
  await walk.moveTo("open")
  await walk.start()
  const page = PAGES.find((one) => one.name === name)
  for (const link of wayTo(page, ids, null))
    await walk.go(link, { first: 2500, quiet: 600 })
}

/** The places of the player's buttons on the open phone, which both players share. */
const AT = {
  menu: [903, 208],
  speed: [553, 347],
  sleep: [789, 347],
  third: [710, 484],
  last: [789, 484],
  empty: [600, 620],
}

/** Folds the phone and opens it again, with a picture after each. */
async function folded(name) {
  await picture(`${name}-closed`, { position: "closed" })
  await picture(`${name}-half-tall`, { position: "half-tall" })
  await picture(`${name}-open-again`, { position: "open" })
}

/** The menus that open out of the speed and of the sleep timer, closed again after the picture. */
async function sides(name) {
  for (const side of ["speed", "sleep"]) {
    await picture(`${name}-${side}`, tap(...AT[side]))
    await walk.step(tap(...AT.empty))
  }
}

const PARTS = {
  async podcast() {
    await open("player-playing")
    await picture("podcast-menu", tap(...AT.menu))
    await walk.step(tap(...AT.empty))
    await picture("podcast-queue", tap(...AT.last))
    await picture("podcast-row-removed", {
      ...swipe(380, 133, 60),
      quiet: 300,
    })
    await folded("podcast-queue")
    await walk.step({ ...tap(...AT.last), quiet: 600 })
    await sides("podcast")
    await picture("podcast-jumped", { ...tap(...AT.third), quiet: 300 })
    await open("player-chapters")
    // The second chapter's row.
    await picture("podcast-chapter-held", hold(200, 182))
    await walk.step(tap(...AT.empty))
    await picture("podcast-chapter-skipped", swipe(380, 182, 60))
    // It plays again: the app keeps this for the next pictures.
    await walk.step(swipe(380, 182, 60))
  },
  async book() {
    await open("books-player-playing")
    await picture("book-menu", tap(...AT.menu))
    await walk.step(tap(...AT.empty))
    await picture("book-chapters", tap(...AT.last))
    await folded("book-chapters")
    await walk.step({ ...tap(...AT.last), quiet: 600 })
    await sides("book")
  },
  async mini() {
    await open("home")
    await picture("mini-held", hold(430, 619))
  },
}
for (const part of parts) await PARTS[part]()

walk.end()
await hands.end()
for (const problem of walk.problems) say(`Look at this: ${problem}`)
run("tar", ["-cf", join(OUT, "pics.tar"), "-C", OUT, "pics"], {
  env: { ...env, COPYFILE_DISABLE: "1" },
})
exit(walk.problems.length > 0 ? 1 : 0)
