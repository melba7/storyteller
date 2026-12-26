// Tests for what look.sh asks of the Mac (see README.md): made-up programs answer in place of
// simctl. Also for the words of a crash report, and for the small server of the podcasts.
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
import { Library } from "./look-library.mjs"
import { readOrder } from "./look-pages.mjs"
import { POSITIONS } from "./look-places.mjs"
import { Walk } from "./look-walk.mjs"

const here = dirname(fileURLToPath(import.meta.url))

/**
 * Lends made-up Mac programs to `work`, by the words of their scripts. Each can write down what it is
 * asked in the file "told" of its folder, and `work` gets a function that reads those lines.
 */
async function withPrograms(programs, work) {
  // oxlint-disable-next-line storyteller/no-tmpdir
  const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const folder = mkdtempSync(join(scratch, "ui-checks-mac-"))
  for (const [name, words] of Object.entries(programs))
    writeFileSync(
      join(folder, name),
      `#!/usr/bin/env bash\ncd "${folder}" || exit 1\n${words}`,
      { mode: 0o755 },
    )
  const path = process.env.PATH
  process.env.PATH = `${folder}:${path}`
  try {
    await work(
      () => readFileSync(join(folder, "told"), "utf8").trim().split("\n"),
      folder,
    )
  } finally {
    process.env.PATH = path
    rmSync(folder, { recursive: true, force: true })
  }
}

test("a busy simulator gets more than one try to start the app", async () => {
  // This one does not open a link the first time, and still lists the app that has ended.
  const xcrun = `echo "$2" >> told
opened="$(grep -c openurl told)"
[ "$2" = openurl ] && [ "$opened" = 1 ] && exit 60
[ "$2" = spawn ] || exit 0
printf '%s\\t0\\tUIKitApplication:app[1a2b][rb-legacy]\\n' 55
[ "$opened" = 2 ] && printf '%s\\t0\\tUIKitApplication:app[3c4d][rb-legacy]\\n' 77
printf '%s\\t0\\tUIKitApplication:app.other[5e6f][rb-legacy]\\n' 88
`
  await withPrograms({ xcrun }, async (told) => {
    const walk = new Walk({
      udid: "phone",
      app: "app",
      hands: { do: () => Promise.resolve({ still: false }) },
      places: POSITIONS,
      order: readOrder(["pages=home"]),
      say() {},
    })
    walk.position = "open"
    await walk.start()
    assert.equal(walk.pid, 77)
    assert.deepEqual(walk.problems, [
      "The app's first page did not come in 90 seconds.",
    ])
    assert.deepEqual(told(), [
      "terminate",
      "spawn",
      "openurl",
      "terminate",
      "spawn",
      "openurl",
      "spawn",
    ])
  })
})

test("a book that arrives although simctl gave up is not sent again", async () => {
  const xcrun = `echo "$2" >> told
[ "$2" = get_app_container ] && pwd
[ "$2" = openurl ] && { touch arrived; exit 60; }
exit 0
`
  const sqlite3 = `[ -e arrived ] && echo the-id
exit 0
`
  await withPrograms({ xcrun, sqlite3 }, async (told, folder) => {
    writeFileSync(join(folder, "lamp.epub"), "")
    const library = new Library({ udid: "phone", app: "app", made: folder })
    assert.equal(await library.takeBook(), "the-id")
    assert.equal(told().filter((word) => word === "openurl").length, 1)
  })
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
  assert.equal(crashWords(text)?.length, 4)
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
