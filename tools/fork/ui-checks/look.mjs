// Takes pictures of the app's pages on a simulator of its lane, quickly (see README.md). look.sh
// starts it; look-pages.mjs knows the words of an order.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, env, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { Library, serve } from "./look-library.mjs"
import { media } from "./look-media.mjs"
import {
  linksOf,
  pictureName,
  PHONE_POSITIONS,
  POSITIONS,
  readOrder,
  stops,
  TEXTS,
} from "./look-pages.mjs"
import {
  allowLinks,
  buildHands,
  dress,
  Hands,
  phoneOf,
  run,
  simctl,
} from "./look-phone.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const APP = env.LOOK_APP
const OUT = env.LOOK_OUT
const LANE = env.LOOK_SIM ?? "Storyteller look"
const PORT = Number(env.LOOK_PORT ?? 8400)
const CACHE = env.TMPDIR ?? "/tmp"

const say = (text) => stdout.write(`${text}\n`)
const began = Date.now()
const steps = []
async function took(what, work) {
  const from = Date.now()
  const result = await work()
  steps.push({ what, ms: Date.now() - from })
  say(
    `${((Date.now() - began) / 1000).toFixed(1).padStart(6)} s  ${what} (${((Date.now() - from) / 1000).toFixed(1)} s)`,
  )
  return result
}

function stop(message) {
  say(message)
  exit(2)
}

let order
try {
  order = readOrder(argv.slice(2))
} catch (error) {
  stop(error.message)
}
if (!APP || !existsSync(join(APP, "Info.plist")))
  stop("Say which built app to look at: LOOK_APP=PATH")
if (!OUT) stop("Say where the pictures go: LOOK_OUT=FOLDER")
const PICTURES = join(OUT, "pics")
mkdirSync(PICTURES, { recursive: true })
const id = run("/usr/libexec/PlistBuddy", [
  "-c",
  "Print :CFBundleIdentifier",
  join(APP, "Info.plist"),
]).trim()

// --- The phone and what is on it ---------------------------------------------------------------
const made = await took("covers and sounds", () => media(HERE, CACHE))
const udid = await took("simulator", () => phoneOf(LANE, order.phone))
await took("letters and look", () =>
  dress(udid, TEXTS[order.text], order.looks[0]),
)
allowLinks(udid, id)
const hands = new Hands(
  await took("look-sim", () => buildHands(HERE, CACHE)),
  udid,
)
const base = `http://127.0.0.1:${PORT}`
const served = join(CACHE, `look-served-${PORT}`)
serve(HERE, served, PORT)
const library = new Library({ udid, app: id, made, served, base })

const places = order.phone === "duo" ? POSITIONS : PHONE_POSITIONS
const screenOf = (position) => places[position].screen ?? biggest
const biggest =
  order.phone === "duo"
    ? null
    : run("xcrun", ["simctl", "io", udid, "enumerate"])
        .match(/Pixel Size: \{(\d+), (\d+)\}/)
        ?.slice(1)
        .join("x")

let pid = 0
let position = null
let look = order.looks[0]
const problems = []

const wait = (more) =>
  hands.do({
    screen: screenOf(position),
    pid,
    first: 1500,
    quiet: 300,
    limit: 20_000,
    ...more,
  })

/** Starts the app anew and waits until it has drawn its first page. */
async function start() {
  const said = simctl("launch", "--terminate-running-process", udid, id)
  pid = Number(/: (\d+)/.exec(said)?.[1] ?? 0)
  await wait({ first: 4000, quiet: 600 })
}
const end = () => {
  try {
    simctl("terminate", udid, id)
  } catch {
    // It was not running.
  }
}

async function moveTo(next, more = {}) {
  const { hinge, turn } = places[next]
  const from = places[position] ?? {}
  position = next
  return wait({
    ...(from.turn !== turn && { turn }),
    ...(from.hinge !== hinge && { hinge }),
    ...more,
  })
}

// --- The walk ----------------------------------------------------------------------------------
const pictures = []

async function lookAt(stopAt, ids) {
  const { page, opens } = stopAt
  const name = pictureName(page.name, stopAt.position, stopAt.look)
  const picture = { jpg: join(PICTURES, `${name}.jpg`), scale: order.scale }
  let answer
  const from = Date.now()
  if (stopAt.look !== look) {
    look = stopAt.look
    const changed = wait({ first: 3000 })
    simctl("ui", udid, "appearance", look)
    answer = await changed
  }
  if (opens) {
    if (stopAt.position !== position) await moveTo(stopAt.position)
    const links = ["", ...linksOf(page, ids)]
    for (const [n, link] of links.entries()) {
      const last = n === links.length - 1
      answer = await wait({
        open: `storyteller:///${link}`,
        ...(n === 0 && !last && { first: 600, quiet: 150 }),
        ...(last && picture),
      })
    }
  } else
    answer =
      stopAt.position === position
        ? await wait({ first: 1, ...picture })
        : await moveTo(stopAt.position, picture)
  const ms = Date.now() - from
  pictures.push({
    page: page.name,
    position: stopAt.position,
    look: stopAt.look,
    ms,
    ...answer,
  })
  const wrong =
    answer.error ??
    (answer.still === false
      ? "it never stood still"
      : opens && answer.first === null && page.links.length > 0
        ? "its link changed nothing"
        : null)
  if (wrong) problems.push(`${name}: ${wrong}`)
  say(
    `${((Date.now() - began) / 1000).toFixed(1).padStart(6)} s  ${name} ${(ms / 1000).toFixed(2)} s${wrong ? `  (${wrong})` : ""}`,
  )
}

async function walk(pages, ids) {
  for (const next of stops(pages, order.at, order.looks)) {
    await lookAt(next, ids)
    try {
      process.kill(pid, 0)
    } catch {
      problems.push(`${next.page.name}: the app ended by itself`)
      await start()
    }
  }
}

const empty = order.pages.filter(({ kind }) => kind === "empty")
const full = order.pages.filter(({ kind }) => kind !== "empty")
await moveTo(order.at[0])
end()
await took("the app itself", () => {
  try {
    simctl("uninstall", udid, id)
  } catch {
    // It was not there.
  }
  simctl("install", udid, APP)
})
await took("its first start", async () => {
  await start()
  await library.tables()
  end()
  library.charts()
})
if (empty.length > 0) {
  await took("start", start)
  await walk(empty, { playlist: "starter-new-releases" })
  end()
}
if (full.length > 0) {
  const ids = await took("the made-up library", () => library.fill())
  await took("start", start)
  ids.lamp = await took("the read-aloud book", () => library.takeBook())
  await wait({ first: 500 })
  end()
  library.read(ids.lamp)
  await took("start", start)
  if (full.some(({ kind }) => kind === "books")) {
    await took("the book in the player", () =>
      wait({
        open: `storyteller:///listen/${ids.lamp}?format=readaloud`,
        limit: 30_000,
      }),
    )
  }
  await walk(full, ids)
  library.keepColours()
}
end()
await hands.end()

// --- What the run leaves behind ----------------------------------------------------------------
writeFileSync(
  join(OUT, "look.json"),
  `${JSON.stringify({ order: { ...order, pages: order.pages.map(({ name }) => name) }, app: APP.split("/").at(-2), steps, pictures, problems }, null, 1)}\n`,
)
run("tar", ["-cf", join(OUT, "pics.tar"), "-C", OUT, "pics"])
const all = pictures.map(({ ms }) => ms).sort((a, b) => a - b)
say(
  `${readdirSync(PICTURES).length} pictures in ${((Date.now() - began) / 1000).toFixed(0)} s, a picture in ${(all[all.length >> 1] / 1000).toFixed(2)} s (half of them are quicker).`,
)
for (const problem of problems) say(`Look at this: ${problem}`)
exit(0)
