// Whether the reader keeps its place (see README.md): opens the read-aloud book, turns some pages by
// a finger, folds, opens and turns the phone, and takes a picture after each move. The words of the
// first pictures have to be on the later ones too. Then it starts the app afresh, once as it is
// (the highlights have to be there at the first look) and once with a font whose file has a space in
// its name (the app has to live).
import { copyFileSync, existsSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { env, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { Library, serve } from "./look-library.mjs"
import { media } from "./look-media.mjs"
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
const { LOOK_APP: APP, LOOK_OUT: OUT, LOOK_SIM: LANE = "Storyteller look" } = env
if (!APP || !OUT || !existsSync(join(APP, "Info.plist"))) {
  stdout.write("Say LOOK_APP=PATH and LOOK_OUT=FOLDER\n")
  exit(2)
}
const PORT = Number(env.LOOK_PORT ?? 8400)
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
/** Takes a picture of what is there, after the phone has gone into `position` when one is given. */
async function picture(name, position) {
  count += 1
  const file = `${String(count).padStart(2, "0")}-${name}`
  const jpg = join(PICTURES, `${file}.jpg`)
  const more = { jpg, scale: 0.5, quiet: 700 }
  await (position ? walk.moveTo(position, more) : walk.step(more))
  if (!(await walk.ended(file))) say(file)
}
/** Turns `times` pages of the open phone: the finger goes from the right to the left. */
async function turnPages(times) {
  for (let i = 0; i < times; i += 1)
    await walk.step({
      finger: {
        edge: 0,
        path: [
          [640, 300, 0],
          [240, 300, 0.25],
        ],
      },
      changes: true,
      quiet: 500,
    })
}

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
library.read(ids.lamp)
const reader = `read/${ids.lamp}?format=readaloud`

await walk.start()
await walk.go(reader, { first: 4000, quiet: 800 })
await picture("first-opening")
await turnPages(3)
await picture("three-pages-on")
for (const [name, position] of [
  ["folded", "closed"],
  ["unfolded", "open"],
  ["half", "half"],
  ["upright", "open-tall"],
  ["back", "open"],
  ["folded-again", "closed"],
  ["on-its-side", "closed-side"],
  ["folded-once-more", "closed"],
  ["at-the-end", "open"],
])
  await picture(name, position)

walk.end()
await walk.start()
await walk.go(reader, { first: 4000, quiet: 800 })
await picture("started-again")

walk.end()
const fonts = join(library.data, "Documents/fonts")
mkdirSync(fonts, { recursive: true })
copyFileSync(
  "/System/Library/Fonts/Supplemental/Courier New.ttf",
  join(fonts, "Courier New.ttf"),
)
const font = { filename: "Courier New.ttf", name: "Courier New", type: "ttf" }
const before = run("sqlite3", [
  library.books,
  "SELECT name, value FROM preferences WHERE name IN ('customFonts', 'typography')",
])
const set = (name, value) =>
  run("sqlite3", [
    library.books,
    `UPDATE preferences SET value = '${value.replaceAll("'", "''")}' WHERE name = '${name}'`,
  ])
set("customFonts", JSON.stringify([font]))
run("sqlite3", [
  library.books,
  "UPDATE preferences SET value = json_set(value, '$.fontFamily', 'Courier New') WHERE name = 'typography'",
])
await walk.start()
await walk.go(reader, { first: 4000, quiet: 800 })
await picture("font-with-a-space")
walk.end()
for (const line of before.trim().split("\n")) {
  const cut = line.indexOf("|")
  if (cut > 0) set(line.slice(0, cut), line.slice(cut + 1))
}

await hands.end()
for (const problem of walk.problems) say(`Look at this: ${problem}`)
run("tar", ["-cf", join(OUT, "pics.tar"), "-C", OUT, "pics"], {
  env: { ...env, COPYFILE_DISABLE: "1" },
})
exit(walk.problems.length > 0 ? 1 : 0)
