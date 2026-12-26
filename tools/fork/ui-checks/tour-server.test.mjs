import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, before, test } from "node:test"
import { fileURLToPath } from "node:url"

import { freePort } from "./free-port.mjs"

const here = dirname(fileURLToPath(import.meta.url))
// oxlint-disable-next-line storyteller/no-tmpdir
const folder = mkdtempSync(join(tmpdir(), "tour-server-"))
const sound = Buffer.alloc(8 * 1024, 7)
const line = (words) => writeFileSync(join(folder, "net"), words)
let server
let base

before(async () => {
  writeFileSync(join(folder, "tone.m4a"), sound)
  const port = await freePort(18490)
  base = `http://127.0.0.1:${port}`
  server = spawn(process.execPath, [
    join(here, "tour-server.mjs"),
    folder,
    String(port),
  ])
  await once(server.stdout, "data")
})
after(() => {
  server?.kill()
  rmSync(folder, { recursive: true, force: true })
})

const fetched = async (name) => {
  const start = performance.now()
  const bytes = Buffer.from(
    await (await fetch(`${base}/${name}`)).arrayBuffer(),
  )
  return { bytes, ms: performance.now() - start }
}

test("a slow line brings the whole file, a little at a time", async () => {
  line("8")
  const { bytes, ms } = await fetched("harbour-0.m4a")
  assert.ok(bytes.equals(sound))
  assert.ok(ms > 700, `${ms} ms`)
  line("")
  assert.ok((await fetched("harbour-0.m4a")).ms < 500)
})

test("a line that goes away ends what is on its way, and answers nothing after that", async () => {
  line("4")
  const half = fetched("harbour-0.m4a")
  setTimeout(() => line("off"), 400)
  await assert.rejects(half)
  await assert.rejects(fetched("harbour-0.m4a"))
  line("")
  assert.ok((await fetched("harbour-0.m4a")).bytes.equals(sound))
})
