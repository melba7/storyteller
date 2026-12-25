// Whether the reader does what a person expects of it (see README.md). Its parts, by name:
//
//   places  opens the read-aloud book, turns some pages by a finger, folds, opens and turns the
//           phone, and takes a picture after each move. The words of the first pictures have to be on
//           the later ones too. Then it starts the app afresh: the highlights have to be there.
//   touch   hides and shows the bars, opens the menu "…", a highlight's menu and the player, and
//           closes the player again.
//   sheets  folds and turns the phone while the contents and the reading settings are open. The
//           sheet has to stay, and the page under it too.
//   words   selects a word, folds and opens the phone, and gives the word a colour.
//   note    opens a footnote.
//   sepia   the page and its sheets in another reading theme.
//   font    a font whose file has a space in its name. The app has to live.
import { copyFileSync, existsSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, env, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { freePort } from "./free-port.mjs"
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
const {
  LOOK_APP: APP,
  LOOK_OUT: OUT,
  LOOK_SIM: LANE = "Storyteller look",
} = env
if (!APP || !OUT || !existsSync(join(APP, "Info.plist"))) {
  stdout.write("Say LOOK_APP=PATH and LOOK_OUT=FOLDER\n")
  exit(2)
}
const parts =
  argv.length > 2
    ? argv.slice(2)
    : ["places", "touch", "sheets", "words", "note", "sepia", "font"]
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

/** Starts the app afresh and opens the book in it. */
async function openBook() {
  walk.end()
  await walk.start()
  await walk.go(reader, { first: 4000, quiet: 800 })
}
/** Changes rows of the app's preferences for `look`, and puts them back afterwards. */
async function withPreferences(changes, look) {
  walk.end()
  const names = Object.keys(changes)
  const before = names.map((name) => {
    const query = `SELECT value FROM preferences WHERE name = '${name}'`
    return [name, run("sqlite3", [library.books, query]).trim()]
  })
  const set = (name, value) =>
    run("sqlite3", [
      library.books,
      `UPDATE preferences SET value = '${value.replaceAll("'", "''")}' WHERE name = '${name}'`,
    ])
  for (const [name, old] of before) {
    const wanted = changes[name]
    set(
      name,
      JSON.stringify(
        typeof wanted === "function" ? wanted(JSON.parse(old)) : wanted,
      ),
    )
  }
  await openBook()
  await look()
  walk.end()
  for (const [name, old] of before) set(name, old)
}
const touch = (x, y, seconds) =>
  walk.step({
    finger: {
      edge: 0,
      path: [
        [x, y, 0],
        [x, y, seconds],
      ],
    },
    quiet: 700,
  })
const tap = (x, y) => touch(x, y, 0.08)
const press = (x, y) => touch(x, y, 0.9)

const PARTS = {
  async places() {
    await openBook()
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
    await openBook()
    await picture("started-again")
  },
  async touch() {
    await openBook()
    // A tap in the middle of the left page hides the bars, and another one shows them. Their glass
    // has to be there again.
    await tap(280, 560)
    await picture("bars-hidden")
    await tap(280, 560)
    await picture("bars-again")
    // The last button of the strip on the open phone.
    await tap(903, 366)
    await picture("menu")
    await tap(475, 60)
    // A highlight of the made-up book is in the fourth line of the first page.
    await tap(300, 218)
    await picture("highlight")
    await tap(475, 60)
    // The line at the bottom, right of the fold.
    await tap(620, 632)
    await picture("player")
    await walk.step({
      finger: {
        edge: 0,
        path: [
          [475, 60, 0],
          [475, 620, 0.25],
        ],
      },
      quiet: 700,
    })
    await picture("player-closed")
  },
  async sheets() {
    await openBook()
    await turnPages(2)
    for (const [sheet, name] of [
      [
        `navigation-menu/toc?uuid=${ids.lamp}&format=readaloud&mode=text`,
        "contents",
      ],
      [`reading-settings?uuid=${ids.lamp}`, "settings"],
    ]) {
      await walk.go(sheet, { first: 1500, quiet: 800 })
      await picture(name)
      for (const position of ["closed", "half", "open-tall", "open"])
        await picture(`${name}-${position}`, position)
      // Beside the sheet.
      await tap(60, 330)
      await picture(`${name}-closed-again`)
    }
  },
  async words() {
    await openBook()
    // "letter", in the first line of the first page.
    await press(182, 171)
    await picture("word")
    await picture("word-folded", "closed")
    await picture("word-unfolded", "open")
    await press(182, 171)
    // The third colour of the menu over it.
    await tap(160, 126)
    await picture("word-green")
    await tap(182, 171)
    await picture("word-its-menu")
  },
  async note() {
    await openBook()
    await turnPages(1)
    await picture("page-with-a-note")
    // In the third line of the left page.
    await tap(342, 82)
    await picture("note")
    await picture("note-folded", "closed")
    await picture("note-unfolded", "open")
  },
  async sepia() {
    await withPreferences(
      { darkMode: false, lightTheme: "Sepia" },
      async () => {
        await picture("sepia")
        for (const sheet of [
          `navigation-menu/toc?uuid=${ids.lamp}&format=readaloud&mode=text`,
          `reading-settings?uuid=${ids.lamp}`,
        ]) {
          await walk.go(sheet, { first: 1500, quiet: 800 })
          await picture(`sepia-${sheet.split(/[?/]/)[0]}`)
          await walk.go(reader, { first: 1500, quiet: 800 })
        }
      },
    )
  },
  async font() {
    const fonts = join(library.data, "Documents/fonts")
    const filename = "Courier New.ttf"
    mkdirSync(fonts, { recursive: true })
    copyFileSync(
      `/System/Library/Fonts/Supplemental/${filename}`,
      join(fonts, filename),
    )
    await withPreferences(
      {
        customFonts: [{ filename, name: "Courier New", type: "ttf" }],
        typography: (old) => ({ ...old, fontFamily: "Courier New" }),
      },
      () => picture("font-with-a-space"),
    )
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
