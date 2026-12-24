import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

import { coverCopies, storedName } from "./cover-copies.mjs"

const URL = "http://127.0.0.1:8479/harbour.png"

// oxlint-disable-next-line storyteller/no-tmpdir
const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()

test("finds the pictures by the names SDWebImage gives them", () => {
  // Both were seen in the simulator.
  assert.equal(storedName(URL), "2947fc67f24414462bb7a4336376609a")
  assert.equal(storedName(URL, 588, 588), "228b8f38a6fbcf73fa8618ccae7f478b")
})

test("tells a copy that is too small for its place", () => {
  const folder = mkdtempSync(join(scratch, "covers-"))
  try {
    // Each picture holds its own width here, which the tour asks `sips` for.
    const keep = (name, pixels) =>
      writeFileSync(join(folder, `${name}.png`), String(pixels))
    keep(storedName(URL), 900)
    keep(storedName(URL, 90, 91), 90)
    // The bug: the player's cover, made from the small player's.
    keep(storedName(URL, 588, 588), 90)
    // The picture itself is not larger.
    keep(storedName(URL, 1206, 1207), 900)
    keep("another-picture", 10)
    assert.deepEqual(
      coverCopies(URL, folder, (file) => Number(readFileSync(file, "utf8"))),
      [
        { place: 90, pixels: 90, enough: true },
        { place: 588, pixels: 90, enough: false },
        { place: 1206, pixels: 900, enough: true },
      ],
    )
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
