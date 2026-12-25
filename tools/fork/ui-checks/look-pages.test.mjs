// Tests for the words of an order of look.sh (see README.md): the pages, the way to each of them,
// and the order in which their pictures are taken.
// Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

import { PAGES, pictureName, readOrder, stops, wayTo } from "./look-pages.mjs"
import { PHONE_POSITIONS, POSITIONS } from "./look-places.mjs"

const APP = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../applications/mobile/app/(root)",
)
/** Pages without a picture: the note one has tapped in a book, and Android's way to the player. */
const LEFT_OUT = ["footnote", "notification.click"]
const IDS = Object.fromEntries(
  PAGES.flatMap(({ links }) =>
    links.flatMap((link) => [...link.matchAll(/\{(\w+)\}/g)]),
  ).map(([, key]) => [key, `id-of-${key}`]),
)

/** The app's routes as Expo Router reads them from its files: "book/[uuid]" for "book/any". */
function routes() {
  return readdirSync(APP, { recursive: true })
    .filter((file) => file.endsWith(".tsx") && !/(^|\/)_layout\./.test(file))
    .map((file) => file.replace(/\.tsx$/, "").replace(/(^|\/)index$/, ""))
    .flatMap((file) => {
      // One file can stand for a page of several tabs: "(home,new,library,search)/latest".
      const tabs = /\((\w+(?:,\w+)+)\)/.exec(file)
      return tabs
        ? tabs[1].split(",").map((tab) => file.replace(tabs[0], `(${tab})`))
        : [file]
    })
}

const fits = (route, path) => {
  const parts = route.split("/")
  const given = path.split("/")
  return (
    parts.length === given.length &&
    parts.every((part, n) => part === given[n] || part.startsWith("["))
  )
}
const names = (pages) => pages.map(({ name }) => name)

/** The widget's link has no page: app/+native-intent.tsx opens the player for it. */
const ANSWERED = ["continue"]

test("every link leads to a page of the app, and no page of the app is forgotten", () => {
  const all = routes()
  const seen = new Set()
  for (const page of PAGES)
    for (const link of wayTo(page, IDS, null)) {
      const path = link.split("?")[0]
      if (ANSWERED.includes(path)) continue
      const route =
        all.find((one) => one === path) ?? all.find((one) => fits(one, path))
      assert.ok(route !== undefined, `${page.name}: there is no page ${path}`)
      seen.add(route.replace(/\((home|new|library|search)\)/, "(tab)"))
    }
  // A link to one of upstream's book pages leads to the same page in the tabs, which is the one in
  // the picture (apple-look/links.ts).
  const upstreams = (route) => route.replace("podcasts/(tabs)/(tab)/", "")
  const missing = new Set(
    all
      .map((route) => route.replace(/\((home|new|library|search)\)/, "(tab)"))
      .filter(
        (route) =>
          !seen.has(route) &&
          !seen.has(upstreams(route)) &&
          !LEFT_OUT.includes(route),
      ),
  )
  assert.deepEqual(
    [...missing],
    [],
    "Give these pages a name in look-pages.mjs, or say in this test why they have no picture.",
  )
})

test("a page's name can be a part of a picture's name", () => {
  for (const { name } of PAGES) assert.match(name, /^[a-z]+(-[a-z]+)*$/)
  assert.equal(pictureName("home", "open", "dark"), "home--open--dark")
})

test("without a word it is the quick round of the closed and the open phone", () => {
  const order = readOrder([])
  assert.equal(order.phone, "duo")
  assert.deepEqual(order.at, ["closed", "open"])
  assert.deepEqual(order.looks, ["dark"])
  assert.equal(order.text, "mo")
  assert.ok(order.pages.length < 20)
  assert.deepEqual(readOrder(["phone=iphone"]).at, ["phone"])
})

test("words choose the pages, the positions and the looks", () => {
  const some = readOrder(["pages=player,home", "at=open,closed", "look=both"])
  // They are visited in the order of the list, whatever the order of the words.
  assert.deepEqual(names(some.pages), ["home", "player"])
  assert.deepEqual(some.at, ["closed", "open"])
  assert.deepEqual(some.looks, ["dark", "light"])
  const kinds = readOrder(["pages=books,empty"]).pages
  assert.deepEqual(
    [...new Set(kinds.map(({ kind }) => kind))],
    ["books", "empty"],
  )
  assert.deepEqual(readOrder(["pages=all"]).pages, PAGES)
  assert.deepEqual(readOrder(["at=all"]).at, Object.keys(POSITIONS))
  assert.deepEqual(
    readOrder(["phone=iphone", "at=all"]).at,
    Object.keys(PHONE_POSITIONS),
  )
})

test("a word that nobody knows ends the run before it starts", () => {
  for (const [word, says] of [
    ["page=home", /"page=home" is not understood/],
    ["home", /"home" is not understood/],
    ["pages=hme", /There is no page called "hme"/],
    ["at=folded", /There is no position called "folded"/],
    ["at=phone", /There is no position called "phone"/],
    ["look=blue", /There is no look called "blue"/],
    ["text=big", /There is no text called "big"/],
    ["phone=ipad", /There is no phone called "ipad"/],
    ["scale=9", /scale=/],
  ])
    assert.throws(() => readOrder([word]), says, word)
})

test("each page is reached from a place that puts the page before it away", () => {
  const page = (name) => PAGES.find((one) => one.name === name)
  const way = (name, before) =>
    wayTo(page(name), IDS, before ? page(before) : null)
  assert.deepEqual(way("books-home"), [""])
  assert.deepEqual(way("book"), ["", "book/id-of-book"])
  assert.deepEqual(way("server"), ["", "settings", "server"])
  assert.deepEqual(way("home"), ["podcasts/(tabs)/(home)"])
  assert.deepEqual(way("show", "home"), [
    "podcasts/(tabs)/(home)",
    "podcasts/(tabs)/(home)/show/id-of-show",
  ])
  // All of Podcasts would come up inside a sheet of the reader, if one were still open.
  assert.deepEqual(way("home", "reader-contents"), [
    "",
    "podcasts/(tabs)/(home)",
  ])
  // The reader draws a book's highlights only when it opens that book for the second time.
  const reader = "read/id-of-lamp?format=readaloud"
  assert.deepEqual(way("reader", "fonts"), ["", reader, "", reader])
  assert.deepEqual(way("reading-settings", "reader"), [
    "",
    reader,
    "reading-settings",
  ])
  assert.throws(
    () => wayTo(page("book"), {}, null),
    /"book" needs the id of "book"/,
  )
})

test("a feed's address stays whole inside a link", () => {
  const feed = "http://127.0.0.1:8410/chart-0.xml"
  const link = wayTo(
    PAGES.find(({ name }) => name === "preview"),
    { preview: feed },
    null,
  ).at(-1)
  assert.equal(
    decodeURIComponent(decodeURIComponent(link.split("feed=")[1])),
    feed,
  )
})

test("every picture is taken once, with one fold or turn between two of them", () => {
  const { pages, at, looks } = readOrder([
    "pages=home,show,player",
    "at=all",
    "look=both",
  ])
  const all = stops(pages, at, looks)
  const taken = all.map(({ page, position, look }) =>
    pictureName(page.name, position, look),
  )
  assert.equal(taken.length, 3 * at.length * 2)
  assert.equal(new Set(taken).size, taken.length)

  const half = (position) => POSITIONS[position].into !== undefined
  const whole = all.filter(({ position }) => !half(position))
  // The app goes into a half of the screen once for each half, after everything else.
  assert.deepEqual(all.slice(0, whole.length), whole)
  const halves = all.slice(whole.length).map(({ position }) => position)
  assert.deepEqual(halves, [...halves].sort())
  whole.slice(1).forEach(({ position, page }, n) => {
    const before = whole[n]
    const a = POSITIONS[before.position]
    const b = POSITIONS[position]
    const moves = (a.hinge !== b.hinge) + (a.turn !== b.turn)
    assert.ok(moves <= 1, `${before.position} to ${position}`)
    if (page !== before.page) assert.equal(moves, 0, "a page opens at rest")
  })
})
