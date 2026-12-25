// Tests for the walk of look.sh (see README.md) without a simulator: a made-up look-sim only writes
// down its steps. Also for what the walk leans on: the words of a crash report, and the small server.
// Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

import { crashWords } from "./look-crash.mjs"
import { readOrder } from "./look-pages.mjs"
import { POSITIONS } from "./look-places.mjs"
import { Walk } from "./look-walk.mjs"

const here = dirname(fileURLToPath(import.meta.url))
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

test("a busy simulator gets more than one try to start the app", async () => {
  // oxlint-disable-next-line storyteller/no-tmpdir
  const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const folder = mkdtempSync(join(scratch, "ui-checks-start-"))
  const told = join(folder, "told")
  // An xcrun that writes down what it is asked, and does not open a link the first time. The app
  // that has ended is still in its list.
  writeFileSync(
    join(folder, "xcrun"),
    `#!/usr/bin/env bash
echo "$2" >> "${told}"
opened="$(grep -c openurl "${told}")"
[ "$2" = openurl ] && [ "$opened" = 1 ] && exit 60
[ "$2" = spawn ] || exit 0
printf '%s\\t0\\tUIKitApplication:app[1a2b][rb-legacy]\\n' 55
[ "$opened" = 2 ] && printf '%s\\t0\\tUIKitApplication:app[3c4d][rb-legacy]\\n' 77
printf '%s\\t0\\tUIKitApplication:app.other[5e6f][rb-legacy]\\n' 88
`,
    { mode: 0o755 },
  )
  const path = process.env.PATH
  process.env.PATH = `${folder}:${path}`
  try {
    const run = walkOn(["pages=home", "at=open"], () => ({ still: false }))
    await run.walk.start()
    assert.equal(run.walk.pid, 77)
    assert.deepEqual(run.walk.problems, [
      "The app's first page did not come in 30 seconds.",
    ])
    assert.deepEqual(readFileSync(told, "utf8").trim().split("\n"), [
      "terminate",
      "spawn",
      "openurl",
      "terminate",
      "spawn",
      "openurl",
      "spawn",
    ])
  } finally {
    process.env.PATH = path
    rmSync(folder, { recursive: true, force: true })
  }
})

test("a crash report is read for this app's own end only", () => {
  const report = {
    pid: 42,
    exception: { type: "EXC_BREAKPOINT", signal: "SIGTRAP" },
    asi: { "libswiftCore.dylib": ["Fatal error: Unexpectedly found nil"] },
    usedImages: [{ name: "Storyteller" }],
    faultingThread: 0,
    threads: [
      {
        frames: [
          { imageIndex: 0, symbol: "EPUBView.open()", imageOffset: 7 },
          { imageIndex: 0, imageOffset: 99 },
        ],
      },
    ],
  }
  const text = `{"app_name":"Storyteller"}\n${JSON.stringify(report)}`
  assert.deepEqual(crashWords(text, 42), [
    "EXC_BREAKPOINT SIGTRAP",
    "Fatal error: Unexpectedly found nil",
    "  Storyteller  EPUBView.open()",
    "  Storyteller  99",
  ])
  assert.equal(crashWords(text, 43), null)
})

test("the small server says when a feed has not changed, and takes no news", async () => {
  // oxlint-disable-next-line storyteller/no-tmpdir
  const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const folder = mkdtempSync(join(scratch, "ui-checks-mark-"))
  const port = 40000 + (process.pid % 20000)
  writeFileSync(join(folder, "one.xml"), "<rss/>")
  const serve = (...more) =>
    spawn(process.execPath, [
      join(here, "tour-server.mjs"),
      folder,
      String(port + more.length),
      ...more,
    ])
  const plain = serve()
  const marked = serve("look")
  try {
    await Promise.all([once(plain.stdout, "data"), once(marked.stdout, "data")])
    const ask = (more, options) =>
      fetch(`http://127.0.0.1:${port + more}/one.xml`, options)
    const known = { headers: { "If-None-Match": '"look"' } }
    assert.equal((await ask(1)).headers.get("etag"), '"look"')
    assert.equal((await ask(1, known)).status, 304)
    // The tour's own server gives every file whole, as it always did.
    assert.equal((await ask(0)).headers.get("etag"), null)
    assert.equal((await ask(0, known)).status, 200)
    const news = await ask(1, { method: "POST", body: "{}" })
    assert.equal(news.status, 204)
  } finally {
    plain.kill()
    marked.kill()
    rmSync(folder, { recursive: true, force: true })
  }
})
