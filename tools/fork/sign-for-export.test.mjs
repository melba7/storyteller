// Tests for sign-for-export.sh, with a codesign that only writes down what it was asked.
// Run: node --test tools/fork/
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, delimiter, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const SCRIPT = fileURLToPath(new URL("sign-for-export.sh", import.meta.url))

/** An archive with a framework and the widget inside the app, and the project's folder. */
function setUp({ targets }) {
  // oxlint-disable-next-line storyteller/no-tmpdir
  const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const root = mkdtempSync(join(scratch, "sign for export "))
  const archive = join(root, "app.xcarchive")
  const app = join(archive, "Products", "Applications", "Storyteller.app")
  mkdirSync(join(app, "Frameworks", "hermes.framework"), { recursive: true })
  mkdirSync(join(app, "PlugIns", "ContinueWidget.appex"), { recursive: true })
  const ios = join(root, "ios")
  for (const target of targets) {
    mkdirSync(join(ios, target), { recursive: true })
    writeFileSync(join(ios, target, `${target}.entitlements`), "<plist/>")
  }
  const bin = join(root, "bin")
  mkdirSync(bin)
  const log = join(root, "asked.txt")
  writeFileSync(log, "")
  writeFileSync(
    join(bin, "codesign"),
    `#!/bin/sh\nfor each; do printf '%s\\t' "$each"; done >> "$ASKED"\necho >> "$ASKED"\n`,
  )
  chmodSync(join(bin, "codesign"), 0o755)
  const run = spawnSync("bash", [SCRIPT, archive, ios], {
    encoding: "utf8",
    env: {
      ...process.env,
      ASKED: log,
      PATH: `${bin}${delimiter}${process.env.PATH}`,
    },
  })
  const asked = readFileSync(log, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const words = line.split("\t").filter(Boolean)
      const at = words.indexOf("--entitlements")
      return {
        what: basename(words.at(-1)),
        entitlements: at < 0 ? null : basename(words[at + 1]),
      }
    })
  return { run, asked }
}

test("signs from the inside out, the app and the widget with their own entitlements", () => {
  const { run, asked } = setUp({ targets: ["Storyteller", "ContinueWidget"] })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(asked, [
    { what: "hermes.framework", entitlements: null },
    {
      what: "ContinueWidget.appex",
      entitlements: "ContinueWidget.entitlements",
    },
    { what: "Storyteller.app", entitlements: "Storyteller.entitlements" },
  ])
})

test("stops when a target has no entitlements file, before the app is signed", () => {
  const { run, asked } = setUp({ targets: ["Storyteller"] })
  assert.notEqual(run.status, 0)
  assert.match(run.stderr, /ContinueWidget has no entitlements file/)
  assert.ok(!asked.some(({ what }) => what === "Storyteller.app"))
})
