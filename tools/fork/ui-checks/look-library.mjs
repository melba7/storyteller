// Puts look.sh's made-up library into the app on a simulator (see README.md). The app makes its own
// tables at its first start; then its files take the made-up rows, as in tour.sh.
import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { execPath } from "node:process"

import { bookData } from "./look-books.mjs"
import { chartRows } from "./look-charts.mjs"
import { readingRows } from "./look-epub.mjs"
import { DOWNLOADED, idOf } from "./look-kept.mjs"
import { LAMP } from "./look-lamp.mjs"
import { ownThings } from "./look-own.mjs"
import { run, simctl, until } from "./look-phone.mjs"
import { showData } from "./look-shows.mjs"

const clone = (from, to) =>
  cpSync(from, to, { recursive: true, mode: 2 /* COPYFILE_FICLONE */ })

/** Reads a table without a lock, which could keep the app out of its own file. */
export function ask(file, question) {
  try {
    return run("sqlite3", [`file:${file}?immutable=1`, question]).trim()
  } catch {
    return ""
  }
}
const add = (file, rows) =>
  run("sqlite3", ["-bail", file], {
    input: rows,
    stdio: ["pipe", "pipe", "pipe"],
  })

const hashOf = (files) => {
  const hash = createHash("sha256")
  for (const file of files) hash.update(readFileSync(file))
  return hash.digest("hex")
}

/** The made-up podcasts on this Mac's own address, for as long as this program runs. */
export function serve(here, folder, port) {
  const server = spawn(
    execPath,
    [join(here, "tour-server.mjs"), folder, String(port), "look"],
    { stdio: ["ignore", "ignore", "inherit"] },
  )
  process.on("exit", () => server.kill())
  return server
}

export class Library {
  /** `made` is the folder of look-media.mjs, `served` the one that serve() shows. */
  constructor({ udid, app, made, served, base }) {
    Object.assign(this, { udid, app, made, served, base })
  }

  get data() {
    return simctl("get_app_container", this.udid, this.app, "data").trim()
  }
  get books() {
    return join(this.data, "Documents/SQLite/storyteller.db")
  }
  get podcasts() {
    return join(this.data, "Documents/SQLite/podcasts.db")
  }
  /** Where Swift keeps the downloads, the queue and the times. */
  get swift() {
    return join(this.data, "Library/Application Support/Podcasts")
  }

  /** What tells this build from another: its JavaScript and its program. */
  build(folder) {
    const plist = join(folder, "Info.plist")
    const program = run("/usr/libexec/PlistBuddy", [
      "-c",
      "Print :CFBundleExecutable",
      plist,
    ]).trim()
    return hashOf([plist, join(folder, "main.jsbundle"), join(folder, program)])
  }

  /** Puts this build into the simulator, on top of the one that is there or from nothing. */
  install(folder, fresh) {
    if (fresh) {
      try {
        simctl("uninstall", this.udid, this.app)
      } catch {
        // It was not there.
      }
    } else {
      const there = simctl(
        "get_app_container",
        this.udid,
        this.app,
        "app",
      ).trim()
      if (this.build(there) === this.build(folder)) return
    }
    simctl("install", this.udid, folder)
  }

  /**
   * The ids of the library that an earlier run left in the app, or null when it has to be filled:
   * another program may have used this simulator since, or the files that make the library have
   * changed. After some hours "2 h ago" would no longer be right.
   */
  kept(here) {
    try {
      const { mark, at, ids, counts } = JSON.parse(
        readFileSync(this.note, "utf8"),
      )
      const same =
        mark === this.mark(here) &&
        counts === this.counts() &&
        existsSync(join(this.served, "tone.m4a"))
      return same && Date.now() - at < 6 * 3_600_000 ? ids : null
    } catch {
      return null
    }
  }
  keep(here, ids) {
    const note = {
      mark: this.mark(here),
      at: Date.now(),
      ids,
      counts: this.counts(),
    }
    writeFileSync(this.note, JSON.stringify(note))
  }
  get note() {
    return join(this.data, "Documents/look-library.json")
  }
  mark(here) {
    const files = readdirSync(here).filter((name) =>
      /^(look|made)-(?!pages|places|phone|walk|crash)\w+\.mjs$/.test(name),
    )
    return `${this.base} ${hashOf(files.sort().map((name) => join(here, name)))}`
  }
  /** The app is not running when this is asked, so its files can be read the ordinary way. */
  counts() {
    const count = (file, table) =>
      run("sqlite3", [
        "-readonly",
        file,
        `SELECT count(*) FROM ${table}`,
      ]).trim()
    return [
      count(this.books, "book"),
      count(this.podcasts, "shows"),
      count(this.podcasts, "episodes"),
    ].join(" ")
  }

  /** Whether the app has made the tables of both its files. */
  async tables() {
    const { books, podcasts } = this
    await until(
      "The app's first start",
      90,
      () =>
        ask(
          books,
          "SELECT count(*) FROM pragma_table_info('book') WHERE name = 'server_updated_at'",
        ) === "1" && Number(ask(podcasts, "PRAGMA user_version")) > 0,
    )
  }

  /** The charts alone, for the pages of a phone on which nothing is followed yet. */
  charts() {
    add(this.podcasts, chartRows(this.base, Date.now()).join("\n"))
  }

  /** Everything but the read-aloud book, while the app is not running. Gives the pages' ids. */
  fill() {
    const now = Date.now()
    const sound = join(this.made, "sound.m4a")
    const hash = hashOf([sound])
    const books = bookData(now, this.base.replace("127.0.0.1", "localhost"))
    const shows = showData({
      base: this.base,
      now,
      colours: this.colours(),
      sound: hash,
    })

    rmSync(this.served, { recursive: true, force: true })
    clone(join(this.made, "feeds"), this.served)
    clone(sound, join(this.served, "tone.m4a"))
    for (const [name, text] of Object.entries(shows.feeds))
      writeFileSync(join(this.served, name), text)
    // The app asks its book server for /api/v2/books, and only the last part counts here.
    writeFileSync(join(this.served, "books"), books.answer)

    const { data, swift } = this
    clone(join(this.made, "books"), join(data, "Documents/books"))
    add(this.books, `${books.sql}${ownThings(data, this.app, now)}`)
    add(this.podcasts, `DELETE FROM cache;\n${shows.sql}`)
    for (const [name, text] of Object.entries({
      ...shows.files,
      "book-stats.json": books.stats,
    })) {
      mkdirSync(dirname(join(swift, name)), { recursive: true })
      writeFileSync(join(swift, name), text)
    }
    for (const key of DOWNLOADED)
      clone(sound, join(swift, idOf(key), `${hash}.m4a`))
    return { ...books.ids, ...shows.ids }
  }

  /**
   * Hands the running app the read-aloud book, the way Files or Mail does. Gives its id. Now and then
   * the phone loses such a link, so it gets three tries. On a busy Mac simctl can give up on a link
   * that still arrives, so that alone is no reason to send it again.
   */
  async takeBook() {
    const inbox = join(this.data, "Documents/Inbox")
    const id = () =>
      ask(this.books, `SELECT uuid FROM book WHERE title = '${LAMP}' LIMIT 1`)
    for (let left = 2; ; left -= 1) {
      mkdirSync(inbox, { recursive: true })
      clone(join(this.made, "lamp.epub"), join(inbox, "lamp.epub"))
      try {
        simctl("openurl", this.udid, `file://${join(inbox, "lamp.epub")}`)
      } catch {
        // The book is there or not, whatever simctl says.
      }
      try {
        await until("The import of the read-aloud book", 20, () => id() !== "")
        return id()
      } catch (error) {
        if (left === 0) throw error
      }
    }
  }

  /** Where the listener is in that book, while the app is not running. */
  read(lamp) {
    const manifest = run("sqlite3", [
      "-readonly",
      this.books,
      `SELECT epub_manifest FROM readaloud WHERE book_uuid = '${lamp}'`,
    ])
    const pages = JSON.parse(manifest).readingOrder.map(({ href }) => href)
    add(this.books, readingRows(lamp, pages, Date.now()).join("\n"))
  }

  /**
   * The main colour of each cover, as the app itself measured it in an earlier run. A page whose
   * colour is not known yet measures it when it opens, and is drawn again a moment later.
   */
  colours() {
    const file = join(this.made, "colours.json")
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}
  }
  keepColours() {
    const found = ask(
      this.podcasts,
      "SELECT json_group_object(substr(id, 6), artwork_color) FROM shows WHERE artwork_color IS NOT NULL",
    )
    if (found) writeFileSync(join(this.made, "colours.json"), found)
  }
}
