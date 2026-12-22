// Tests for the picture tour's made-up ads. Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

import { adsFile, markDownloads } from "./tour-ads.mjs"

// oxlint-disable-next-line storyteller/no-tmpdir
const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()

test("each downloaded sound gets its marks, and nothing else does", () => {
  const root = mkdtempSync(join(scratch, "tour-ads-"))
  try {
    const sha = "ab".repeat(32)
    for (const folder of ["one", "two", ".incoming"])
      mkdirSync(join(root, folder))
    writeFileSync(join(root, "index.json"), "{}")
    writeFileSync(join(root, "one", `${sha}.m4a`), "")
    writeFileSync(join(root, "one", "cover.jpg"), "")
    writeFileSync(join(root, "two", "partial.m4a"), "")
    assert.equal(markDownloads(root), 1)
    const made = join(root, "one", `${sha}.ads.apple-on-device.json`)
    assert.ok(existsSync(made))
    const marks = JSON.parse(readFileSync(made, "utf8"))
    assert.equal(marks.sha256, sha)
    // Any other marks are old to a simulator, which has no speech recognition: it says "not
    // available" and lists none.
    assert.equal(marks.prepared, true)
    assert.equal(markDownloads(join(root, "none")), 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("no mark lies over another one, or past the end", () => {
  const { ads, asks, duration } = adsFile("x")
  const all = [...ads, ...asks].sort((a, b) => a.start - b.start)
  for (const [index, one] of all.entries()) {
    assert.ok(one.start < one.end && one.end < duration)
    assert.ok(index === 0 || all[index - 1].end < one.start)
  }
})
