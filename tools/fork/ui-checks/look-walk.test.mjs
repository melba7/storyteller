// Tests for the walk of look.sh (see README.md) without a simulator: a made-up look-sim only writes
// down its steps.
// Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import { test } from "node:test"

import { readOrder } from "./look-pages.mjs"
import { POSITIONS } from "./look-places.mjs"
import { Walk } from "./look-walk.mjs"

const ids = new Proxy({}, { get: (_, key) => String(key) })

/** A walk on a phone that lies open, whose look-sim answers what `answer(step)` gives. */
function walkOn(words, answer = () => ({})) {
  const steps = []
  const order = readOrder(words)
  const walk = new Walk({
    udid: "phone",
    app: "app",
    hands: {
      do(step) {
        steps.push(step)
        return Promise.resolve({ first: 1, still: true, ...answer(step) })
      },
    },
    places: POSITIONS,
    screen: null,
    order,
    out: "/out",
    pics: "/out/pics",
    say() {},
  })
  walk.position = "open"
  walk.pid = process.pid
  return { walk, steps, go: () => walk.pass(order.pages, ids) }
}
const taken = ({ walk }) =>
  walk.pictures.map(({ page, position }) => `${page} ${position}`)

test("a page is opened once, and then only folded", async () => {
  const run = walkOn(["pages=home,show", "at=closed,open,half"])
  await run.go()
  assert.deepEqual(taken(run), [
    "home closed",
    "home half",
    "home open",
    "show open",
    "show half",
    "show closed",
  ])
  assert.deepEqual(
    run.steps.flatMap(({ open }) => open ?? []),
    [
      "storyteller:///podcasts/(tabs)/(home)",
      "storyteller:///podcasts/(tabs)/(home)",
      "storyteller:///podcasts/(tabs)/(home)/show/show",
    ],
  )
  assert.deepEqual(
    run.steps.flatMap(({ hinge }) => hinge ?? []),
    [0, 130, 180, 130, 0],
  )
  assert.deepEqual(run.steps.flatMap(({ jpg }) => jpg ?? []).slice(0, 2), [
    "/out/pics/home--closed--dark.jpg",
    "/out/pics/home--half--dark.jpg",
  ])
  assert.deepEqual(run.walk.problems, [])
})

test("the reader gets time to draw its book before a sheet opens over it", async () => {
  const run = walkOn(["pages=reader-highlights", "at=open"])
  await run.go()
  const sheet = run.steps.at(-1)
  const [root, reader] = run.steps.slice(-3)
  assert.match(reader.open, /\/read\//)
  assert.ok(reader.quiet > root.quiet)
  assert.ok(sheet.jpg)
})

test("the recap gets time to be written, and only when it opens", async () => {
  const run = walkOn(["pages=reader-previously", "at=closed,open"])
  await run.go()
  const taken = run.steps.filter(({ jpg }) => jpg)
  assert.ok(taken[0].quiet >= 2000)
  assert.equal(taken[1].quiet, undefined)
})

test("every fold and turn must show, but for the last half of opening it", async () => {
  const run = walkOn(["pages=home,show", "at=closed,half,open,open-tall"])
  await run.go()
  const moves = run.steps.filter(
    ({ hinge, turn }) => hinge !== undefined || turn,
  )
  assert.deepEqual(
    moves.map(({ hinge, turn, changes }) => [hinge ?? turn, changes ?? false]),
    [
      [0, true],
      [130, true],
      [180, false],
      ["landscape-left", true],
      ["portrait", true],
      [130, true],
      [0, true],
    ],
  )
  // Between half and fully open iOS blurs the page. The outer screen has nothing to compare it with.
  assert.deepEqual(
    moves.map(({ sharp }) => sharp ?? false),
    [false, false, true, false, false, true, false],
  )
})

test("a change of look need not show", async () => {
  // The players take their colours from the cover, and look the same in both.
  const run = walkOn(["pages=home", "at=closed", "look=both"])
  await run.go()
  const [light] = run.steps.filter(({ look }) => look === "light")
  assert.ok(light.jpg)
  assert.equal(light.changes, undefined)
})

test("a page that slides in is not over as soon as it seems", async () => {
  const run = walkOn(["pages=books-home,settings,server", "at=open"])
  await run.go()
  assert.deepEqual(
    run.steps.map(({ open, least }) => [open, least > 0]),
    [
      // Books home is there at once, when nothing has to be put away before.
      ["storyteller:///", false],
      ["storyteller:///", true],
      ["storyteller:///settings", true],
      ["storyteller:///", true],
      ["storyteller:///settings", true],
      ["storyteller:///server", true],
    ],
  )
})

test("a picture that was taken before anything moved is named", async () => {
  const run = walkOn(["pages=home,show", "at=closed,open"], ({ hinge }) =>
    hinge === 180 ? { still: false, first: null } : {},
  )
  await run.go()
  assert.deepEqual(run.walk.problems, [
    "home--open--dark: nothing changed in time",
  ])
  // Only a page that keeps moving gets less time in its next positions.
  assert.ok(run.steps.every(({ limit }) => limit === 12_000))
})

test("what looks wrong is written down with the picture's name", async () => {
  const run = walkOn(["pages=home", "at=closed,open"], ({ jpg }) =>
    jpg?.includes("closed") ? { still: false } : {},
  )
  await run.go()
  assert.deepEqual(run.walk.problems, [
    "home--closed--dark: it never stood still",
  ])
  // The page that never stood still does not get as long a second time.
  const [first, second] = run.steps.filter(({ jpg }) => jpg)
  assert.ok(second.limit < first.limit)
})

test("a page that stood still while the app worked on is named for that", async () => {
  // The recap's model keeps the processor busy for seconds after its last word.
  const run = walkOn(["pages=home", "at=closed,open"], ({ jpg }) =>
    jpg?.includes("closed") ? { still: false, moved: 3400, ms: 12_000 } : {},
  )
  await run.go()
  assert.deepEqual(run.walk.problems, [
    "home--closed--dark: the app was still at work",
  ])
  assert.ok(run.steps.every(({ limit }) => limit === 12_000))
})

test("in Split View the app is taken into a half once, and out again", async () => {
  const run = walkOn(["pages=home,show", "at=open,split-left"], ({ finger }) =>
    finger ? { gap: 0.98 } : {},
  )
  await run.go()
  // It goes there from Books home, because a keyboard would be in the finger's way.
  const way = run.steps.findIndex(({ finger }) => finger)
  assert.equal(run.steps[way - 1].open, "storyteller:///")
  assert.ok(run.steps.slice(way + 1).some(({ open }) => /show$/.test(open)))
  await run.walk.leaveHalf()
  assert.deepEqual(taken(run), [
    "home open",
    "show open",
    "home split-left",
    "show split-left",
  ])
  const { into, out } = POSITIONS["split-left"]
  assert.deepEqual(
    run.steps.flatMap(({ finger }) => finger ?? []),
    [into, out],
  )
  // Only the app's half counts when the page is looked at.
  const last = run.steps.filter(({ jpg }) => jpg).at(-1)
  assert.deepEqual(last.part, POSITIONS["split-left"].part)
})

test("without Split View there are no pictures under its name", async () => {
  const run = walkOn(["pages=home,show", "at=open,split-left,split-right"])
  await run.go()
  assert.deepEqual(taken(run), ["home open", "show open"])
  assert.equal(run.walk.problems.length, 2)
  assert.match(run.walk.problems[0], /^split-left: the app did not go there/)
})

test("a page that ends the app gets one more try, and is then left out", async () => {
  const run = walkOn(["pages=home,show", "at=closed,open"])
  const during = []
  run.walk.ended = (name) => {
    during.push(name)
    return Promise.resolve(name.startsWith("home"))
  }
  await run.go()
  assert.deepEqual(during.slice(0, 2), [
    "home--closed--dark",
    "home--closed--dark",
  ])
  assert.deepEqual(taken(run), ["show open", "show closed"])
})
