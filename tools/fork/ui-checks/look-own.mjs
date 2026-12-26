// What a listener has made their own in look.sh's made-up app (see README.md): fonts of their own,
// what the app noted down today, and its last exchange with the Mac.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"

import { exchange } from "./look-ads.mjs"
import { sql } from "./made-books.mjs"

/** Fonts of this Mac, for the list of one's own fonts. They only ever go into the simulator. */
const FONTS = "/System/Library/Fonts/Supplemental"
const OWN_FONTS = ["Luminari", "Bradley Hand Bold", "Trattatello"]

const LOG = `
7:12:40 AM | ERROR : Could not reach the book server. Trying again in 30 seconds.
7:13:11 AM | ERROR : Could not reach the book server. Trying again in 60 seconds.
7:14:12 AM | WARN : The server answered after 2 tries.
8:02:05 AM | ERROR : The download of "The Drowned Bell" stopped at 41 percent: the connection was lost.
8:02:36 AM | WARN : The download goes on from 41 percent.
9:26:18 AM | ERROR : No narration was found for chapter 23. The book ends with chapter 22.
9:40:51 AM | WARN : The feed of "Soft Launch, Hard Landing" took 11 seconds.
`

/** Copies them the way the app does, which writes no space in a file's name. */
function putFonts(documents) {
  const names = OWN_FONTS.filter((name) =>
    existsSync(join(FONTS, `${name}.ttf`)),
  )
  mkdirSync(join(documents, "fonts"), { recursive: true })
  return names.map((name) => {
    const filename = `${name.replaceAll(" ", "_")}.ttf`
    copyFileSync(join(FONTS, `${name}.ttf`), join(documents, "fonts", filename))
    return { filename, name, type: "ttf" }
  })
}

/** What React Native's AsyncStorage keeps, beside the values that the app has written itself. */
function putValue(data, app, key, value) {
  const file = join(
    data,
    "Library/Application Support",
    app,
    "RCTAsyncLocalStorage_V1/manifest.json",
  )
  const values = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ ...values, [key]: value }))
}

/** Writes the files into the app's folder `data`. Gives the rows for its books' database. */
export function ownThings(data, app, now) {
  const documents = join(data, "Documents")
  const day = new Date(now)
  const date = [day.getDate(), day.getMonth() + 1, day.getFullYear()].join("-")
  writeFileSync(join(documents, `storyteller-${date}.log`), LOG.trimStart())
  putValue(data, app, "podcasts.macExchange", JSON.stringify(exchange(now)))
  const fonts = JSON.stringify(putFonts(documents))
  return `UPDATE preferences SET value = ${sql(fonts)} WHERE name = 'customFonts';`
}
