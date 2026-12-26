// Tests for the tour on a lane of its own (see README.md): the wrapper that turns plain words into
// tour.sh's options, and that nothing in the tour's flows is tied to one place on the Mac.
// Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const LANE = {
  LOOK_APP: "/apps/base/Storyteller.app",
  LOOK_OUT: "/results/a tour",
  LOOK_SIM: "Storyteller lane 2",
  LOOK_PORT: "8420",
}

/** Runs the wrapper beside a tour.sh that only writes down what it was given. */
function lane(words, env = LANE) {
  // oxlint-disable-next-line storyteller/no-tmpdir
  const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const folder = join(mkdtempSync(join(scratch, "tour-lane-")), "with a space")
  mkdirSync(folder)
  copyFileSync(join(here, "tour-lane.sh"), join(folder, "tour-lane.sh"))
  writeFileSync(join(folder, "tour.sh"), '#!/bin/bash\nprintf "%s\\n" "$@"\n', {
    mode: 0o755,
  })
  const ran = spawnSync("bash", [join(folder, "tour-lane.sh"), ...words], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, ...env },
  })
  rmSync(dirname(folder), { recursive: true })
  return ran
}

test("plain words become the tour's options", () => {
  const { stdout, status } = lane([
    "flows=duo-open,measured,books-home",
    "look=dark",
    "text=extra-large",
  ])
  assert.equal(status, 0)
  assert.deepEqual(stdout.trim().split("\n"), [
    "--flows",
    "duo-open measured books-home",
    "--appearance",
    "dark",
    "--text-size",
    "extra-large",
  ])
})

test("without a word it is the whole tour", () => {
  const { stdout, status } = lane([])
  assert.equal(status, 0)
  assert.equal(stdout.trim(), "")
})

test("an unknown word or a missing lane ends it before anything starts", () => {
  const typo = lane(["flow=books-home"])
  assert.equal(typo.status, 2)
  assert.match(typo.stderr, /"flow=books-home" is not understood/)
  const { LOOK_PORT: _, ...rest } = LANE
  const lost = lane([], rest)
  assert.equal(lost.status, 2)
  assert.match(lost.stderr, /LOOK_PORT is not set/)
})

test("no flow of the tour names a port, or two tours would talk to one server", () => {
  const flows = join(here, "flows/tour")
  for (const name of readdirSync(flows))
    assert.doesNotMatch(
      readFileSync(join(flows, name), "utf8"),
      /(localhost|127\.0\.0\.1):\d/,
      name,
    )
  const tour = readFileSync(join(here, "tour.sh"), "utf8")
  assert.match(tour, /^PORT="\$\{LOOK_PORT:-8479\}"$/m)
  assert.doesNotMatch(tour, /848[01]/)
})
