// The walk of look.sh (see README.md): starts the app on a simulator, folds the phone, opens one
// page after the other by its links, and takes a picture of it in each position.
import { rmSync } from "node:fs"
import { join } from "node:path"

import { crashOf } from "./look-crash.mjs"
import { pictureName, stops, wayTo } from "./look-pages.mjs"
import { simctl, until } from "./look-phone.mjs"

/**
 * iOS takes away the line at the bottom of the screen some seconds after a fold: about 250 points of
 * look-sim. A page that has changed by no more than that is right.
 */
const LINE = 300

/**
 * iOS takes longer than this, in ms, to slide a page in, to fold it, and to turn it with the phone (it
 * lies on its side at first). When a move seems to be over sooner, a busy Mac has only stopped in the
 * middle of it.
 */
const MOVE = 400

/** A page that has stood still for so long, in ms, does not keep moving: only the app works on. */
const STOOD = 3000

const link = (path) => `storyteller:///${path}`

/** How long a page on the way to another one gets. The reader draws its book after it has opened. */
const onTheWay = (path) =>
  path.startsWith("read/")
    ? { least: MOVE, quiet: 500 }
    : { least: MOVE, first: 500, quiet: 150 }

export class Walk {
  /**
   * `hands` is look-sim on the phone `udid`, `app` the app's id. `places` are the positions the
   * phone can take, and `screen` is the size of its only screen, when it has only one. The pictures
   * go into the folder `pics`, and crash reports into `out`. `say` writes a line of the run's log.
   */
  constructor({ udid, app, hands, places, screen, order, out, pics, say }) {
    const given = { udid, app, hands, places, screen, order, out, pics, say }
    Object.assign(this, given)
    this.look = order.looks[0]
    this.position = null
    this.pid = 0
    /** The page that is open, or null on the Books home of a start. */
    this.open = null
    /** The last page that never stood still: it gets less time in the next positions. */
    this.restless = null
    this.starts = []
    this.pictures = []
    this.problems = []
  }

  /** One step of look-sim, on the part of the phone that the app has in this position. */
  step(more) {
    const { screen = this.screen, part } = this.places[this.position]
    const { pid } = this
    return this.hands.do({ screen, part, pid, limit: 12_000, ...more })
  }

  /** Opens a page by its link. `more` says how long to wait for it, or takes its picture. */
  go(path, more) {
    return this.step({ open: link(path), ...more })
  }

  // --- The app and the phone ---------------------------------------------------------------------
  /** The app's processes: one, or for a moment around a start none or two. */
  running() {
    return simctl("spawn", this.udid, "launchctl", "list")
      .split("\n")
      .filter((line) => /tion:([\w.-]+)/.exec(line)?.[1] === this.app)
      .map((line) => Number.parseInt(line, 10))
      .filter((pid) => pid > 0)
  }

  end() {
    try {
      simctl("terminate", this.udid, this.app)
    } catch {
      // It was not running.
    }
  }

  /**
   * Starts the app on Books home. By its icon it opens on New, with nothing under it, and a link to
   * Books home then puts that page on top, with a Back button that a listener never sees.
   */
  async start() {
    if (this.places[this.position].out) this.position = "open"
    let before = []
    for (let left = 2; ; left -= 1) {
      this.end()
      // iOS can still name the app that has just ended.
      before = this.running()
      try {
        simctl("openurl", this.udid, link("?from=look"))
        break
      } catch (error) {
        // A simulator that was just made is busy for minutes, and simctl gives up after one.
        if (left === 0) throw error
        this.say(
          "The simulator did not open the app's link in time. Once more.",
        )
      }
    }
    await until("The app's start", 30, () => {
      this.pid = this.running().find((pid) => !before.includes(pid)) ?? 0
      return this.pid > 0
    })
    this.open = null
    // Its start picture can stand still for seconds. A link that comes so early leads elsewhere.
    const answer = await this.step({
      start: true,
      first: 4000,
      quiet: 500,
      limit: 30_000,
    })
    // It can also hang behind that picture, for most of a minute on a busy Mac. An app that hears a
    // link, which leads to where it is, has its first page.
    const heard = await this.go("?from=look", { first: 500, limit: 60_000 })
    this.starts.push({ pid: this.pid, ...answer, heard: heard.ms })
    if (heard.still === false)
      this.problems.push("The app's first page did not come in 90 seconds.")
  }

  /** Whether the app has ended by itself. Then this says why, and starts the app again. */
  async ended(during) {
    try {
      process.kill(this.pid, 0)
      return false
    } catch {
      this.problems.push(`${during}: the app ended by itself`)
    }
    this.say(`${during}: the app ended by itself.`)
    for (const line of await crashOf(this.pid, join(this.out, "crashes")))
      this.say(`  ${line}`)
    await this.hands.do({ flush: true })
    await this.start()
    return true
  }

  /** Folds and turns the phone, or takes the app into one half of it. A fold can have `more`. */
  async moveTo(next, more) {
    const { hinge, turn, into, screen } = this.places[next]
    const from = this.places[this.position] ?? {}
    if (from.out) await this.leaveHalf()
    const held = {
      ...(from.turn !== turn && { turn }),
      ...(from.hinge !== hinge && { hinge }),
    }
    // Only when a half folded phone is opened all the way can everything stay as it is.
    const opened = from.hinge === 130 && held.hinge === 180 && !held.turn
    const moves = Object.keys(held).length > 0
    if (moves && this.position !== null && !opened)
      Object.assign(held, { changes: true, least: MOVE })
    // iOS blurs one side of the hinge then, and on a busy Mac it is slow to clear it.
    if ("hinge" in held && from.screen === screen) held.sharp = true
    this.position = into ? "open" : next
    if (!into) return this.step({ ...held, ...more })
    if (moves) await this.step(held)
    // From its first page: the finger does not get past a keyboard.
    await this.go("", { first: 500 })
    this.open = null
    const { gap, error } = await this.finger(into)
    if (!(gap > 0.85))
      throw new Error(`${next}: ${error ?? "the app did not go there"}`)
    this.position = next
  }

  /** Gives the app the whole screen again, when it is in one half of it. */
  async leaveHalf() {
    const { out } = this.places[this.position]
    if (!out) return
    this.position = "open"
    await this.finger(out)
  }

  /** Moves a finger over the open phone, which takes the app into a half of it or out again. */
  finger(way) {
    return this.step({ finger: way, changes: true, quiet: 600 })
  }

  // --- The pictures ------------------------------------------------------------------------------
  /** Opens the page if it is not open yet, in this position and look, and takes its picture. */
  async arrive({ page, position, look }, ids, picture) {
    if (position !== this.position && this.places[position].into)
      await this.moveTo(position)
    const opens = this.open !== page
    const moves = position !== this.position
    if (look !== this.look) {
      this.look = look
      const turns = { look, changes: true }
      if (!opens && !moves) return this.step({ ...turns, ...picture })
      await this.step(turns)
    }
    if (!opens)
      return moves ? this.moveTo(position, picture) : this.step(picture)
    if (moves) await this.moveTo(position)
    const links = wayTo(page, ids, this.open)
    this.open = page
    const last = links.pop()
    for (const path of links) await this.go(path, onTheWay(path))
    // The first page of a tab, and Books home, are there without sliding in.
    const answer = await this.go(last, {
      ...(links.length > 0 && { least: MOVE }),
      ...(page.rest && { quiet: page.rest }),
      ...picture,
    })
    const { first, still } = answer
    const same = first === null && still !== false && page.links.length > 0
    return { ...answer, ...(same && { same }) }
  }

  /** Takes one picture and writes down what looked wrong. False when the app ended by itself. */
  async lookAt(next, ids) {
    const { page, position, look } = next
    const name = pictureName(page.name, position, look)
    const file = join(this.pics, `${name}.jpg`)
    const from = Date.now()
    const answer = await this.arrive(next, ids, {
      jpg: file,
      scale: this.order.scale,
      ...(this.order.prove && { prove: 1500 }),
      ...(this.restless === page && { limit: 4000 }),
    })
    const all = Date.now() - from
    if (await this.ended(name)) {
      rmSync(file, { force: true })
      return false
    }
    const { ms, moved } = answer
    const stuck = answer.still === false && answer.first === null
    const works = answer.still === false && !stuck && ms - moved >= STOOD
    const restless = answer.still === false && !stuck && !works
    if (restless) this.restless = page
    this.pictures.push({ page: page.name, position, look, all, ...answer })
    const wrong = [
      answer.error,
      stuck && "nothing changed in time",
      works && "the app was still at work",
      restless && "it never stood still",
      answer.late > LINE && `it changed later (${answer.late} points)`,
      answer.same && "its link changed nothing",
    ].filter(Boolean)
    if (wrong.length > 0) this.problems.push(`${name}: ${wrong.join(", ")}`)
    this.say(`${name} (${(all / 1000).toFixed(1)} s) ${wrong.join(", ")}`)
    return true
  }

  /** Takes the order's pictures of these pages, whose links need the `ids` of the library. */
  async pass(pages, ids) {
    // Halves of the screen that the app does not go into, and pages that end it every time.
    const left = new Set()
    for (const next of stops(pages, this.order.at, this.order.looks)) {
      const { page, position } = next
      if (left.has(position) || left.has(page.name)) continue
      try {
        const seen =
          (await this.lookAt(next, ids)) || (await this.lookAt(next, ids))
        if (!seen) left.add(page.name)
      } catch (error) {
        // Without Split View the rest of its round would show the whole screen under a wrong name.
        if (!this.places[position].into) throw error
        left.add(position)
        this.problems.push(error.message)
      }
    }
  }
}
