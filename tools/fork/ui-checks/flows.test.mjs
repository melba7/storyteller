// Tests for the simulator checks' files (see README.md in this folder). They read the flows as
// text, because Maestro itself needs a Mac and a simulator. They catch a command that Maestro's
// documentation does not list, a subflow that does not exist, a test id the app does not have, a
// selector written for only one of the two modes, a script that is not executable and a file
// that must never be in the repository.
// Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, extname, join, relative, resolve } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const flowsDir = join(here, "flows")

/** The commands the flows may use. Each one is on a page of docs.maestro.dev's API reference. */
const COMMANDS = new Set([
  "assertNotVisible",
  "assertTrue",
  "assertVisible",
  "copyTextFrom",
  "doubleTapOn",
  "eraseText",
  "evalScript",
  "extendedWaitUntil",
  "inputText",
  "launchApp",
  "longPressOn",
  "openLink",
  "pressKey",
  "repeat",
  "runFlow",
  "scroll",
  "scrollUntilVisible",
  "setOrientation",
  "stopApp",
  "swipe",
  "takeScreenshot",
  "tapOn",
  "waitForAnimationToEnd",
])

/** The test ids the app's Podcasts screens get in milestone S1, and the transcript page's. */
const TEST_IDS = new Set([
  "podcasts-mini-player",
  "podcasts-player",
  "podcasts-player-close",
  "podcasts-transcript",
  "podcasts-transcript-close",
])

/** The seven flows Mo (or CI) runs. The files in `flows/lib` are only called by these. */
const FLOWS = [
  "smoke",
  "player-opens-once",
  "player-tap-during-close",
  "scroll",
  "cold-start",
  "background-play",
  "stress",
]

function yamlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? yamlFiles(join(dir, entry.name))
      : extname(entry.name) === ".yaml"
        ? [join(dir, entry.name)]
        : [],
  )
}

function allFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? allFiles(join(dir, entry.name))
      : [join(dir, entry.name)],
  )
}

/** The lines of a flow without comments. */
function codeLines(file) {
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("#"))
}

test("the seven flows exist at the top of flows/", () => {
  for (const name of FLOWS) {
    assert.ok(existsSync(join(flowsDir, `${name}.yaml`)), `${name}.yaml`)
  }
  // Maestro runs only the files at the top of a folder, so a stray file would be run as a flow.
  const top = readdirSync(flowsDir).filter((n) => n.endsWith(".yaml"))
  assert.deepEqual(top.sort(), FLOWS.map((n) => `${n}.yaml`).sort())
})

test("every flow starts with the app id from the environment", () => {
  for (const file of yamlFiles(flowsDir)) {
    const text = readFileSync(file, "utf8")
    const [header, commands] = text.split(/^---$/m)
    assert.ok(commands, `${relative(here, file)} has no --- line`)
    assert.match(header, /^appId: \$\{APP_ID\}$/m, relative(here, file))
  }
})

test("every command is one the documentation lists", () => {
  for (const file of yamlFiles(flowsDir)) {
    for (const line of codeLines(file)) {
      const match = /^\s*-\s+([A-Za-z]+)\s*(?::|$)/.exec(line)
      if (!match) continue
      assert.ok(
        COMMANDS.has(match[1]),
        `${relative(here, file)}: "${match[1]}" is not in the list of commands`,
      )
    }
  }
})

test("every subflow that is called exists", () => {
  for (const file of yamlFiles(flowsDir)) {
    for (const line of codeLines(file)) {
      const target =
        /^\s*-\s+runFlow:\s+(\S+\.yaml)\s*$/.exec(line)?.[1] ??
        /^\s*file:\s+(\S+\.yaml)\s*$/.exec(line)?.[1]
      if (!target) continue
      const path = resolve(dirname(file), target)
      assert.ok(existsSync(path), `${relative(here, file)} calls ${target}`)
    }
  }
})

test("an id selector is one of the app's test ids", () => {
  for (const file of yamlFiles(flowsDir)) {
    for (const line of codeLines(file)) {
      const match = /^\s*id:\s+"?([^"\s]+)"?\s*$/.exec(line)
      if (!match) continue
      assert.ok(
        TEST_IDS.has(match[1]),
        `${relative(here, file)}: unknown id ${match[1]}`,
      )
    }
  }
})

test("a step that uses an id also has the same step for the labels", () => {
  for (const file of yamlFiles(join(flowsDir, "lib"))) {
    const text = readFileSync(file, "utf8")
    const usesIds = /^\s*id:/m.test(text)
    const hasIdsBranch = text.includes("${SELECTORS == 'ids'}")
    const hasLabelsBranch = text.includes("${SELECTORS != 'ids'}")
    assert.equal(hasIdsBranch, usesIds, relative(here, file))
    if (usesIds) assert.ok(hasLabelsBranch, `${relative(here, file)}: labels`)
  }
})

test("the only conditions are the two selector modes, the phone on its side and very large text", () => {
  for (const file of yamlFiles(flowsDir)) {
    for (const line of codeLines(file)) {
      const match = /^\s*true:\s+(.*)$/.exec(line)
      if (!match) continue
      assert.match(
        match[1],
        /^\$\{(SELECTORS (==|!=) 'ids'|TURNED (==|!=) 'sideways'|TEXT\.indexOf\('accessibility'\) (==|!=) 0)\}$/,
      )
    }
  }
})

test("the scripts are executable and have no syntax error", () => {
  const scripts = readdirSync(here).filter(
    (name) => name.endsWith(".sh") || name.endsWith(".command"),
  )
  assert.ok(scripts.includes("run.sh"))
  assert.ok(scripts.includes("Run the UI checks.command"))
  assert.ok(scripts.includes("Install the UI check tools.command"))
  for (const name of scripts) {
    const path = join(here, name)
    assert.ok(statSync(path).mode & 0o111, `${name} is not executable`)
    const result = spawnSync("bash", ["-n", path], { encoding: "utf8" })
    assert.equal(result.status, 0, `${name}: ${result.stderr}`)
  }
})

test("run.sh knows the same flows as the folder", () => {
  const script = readFileSync(join(here, "run.sh"), "utf8")
  const line = /^ALL_FLOWS="([^"]*)"$/m.exec(script)
  assert.ok(line, "run.sh has no ALL_FLOWS line")
  assert.deepEqual(line[1].split(" "), FLOWS)
})

test("tour.sh runs every flow of the picture tour", () => {
  const script = readFileSync(join(here, "tour.sh"), "utf8")
  const line = /^ALL_FLOWS="([^"]*)"$/m.exec(script)
  assert.ok(line, "tour.sh has no ALL_FLOWS line")
  // The open- files are the starts the other flows share.
  const flows = readdirSync(join(flowsDir, "tour"))
    .filter((name) => !name.startsWith("open-"))
    .map((name) => name.replace(/\.yaml$/, ""))
  assert.deepEqual(line[1].split(" ").sort(), flows.sort())
})

test("the tour's pictures each have their own name", () => {
  const names = yamlFiles(join(flowsDir, "tour")).flatMap((file) =>
    codeLines(file).flatMap(
      (line) => /^\s*-\s+takeScreenshot:\s+(\S+)$/.exec(line)?.[1] ?? [],
    ),
  )
  assert.ok(names.length > 0)
  assert.equal(new Set(names).size, names.length)
})

test("the made-up library has every file its rows and its book name", () => {
  // oxlint-disable-next-line storyteller/no-tmpdir
  const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const root = mkdtempSync(join(scratch, "ui-checks-tour-"))
  try {
    const made = spawnSync(
      process.execPath,
      [join(here, "tour-books.mjs"), "--out", root],
      { encoding: "utf8" },
    )
    assert.equal(made.status, 0, made.stderr)
    const seed = readFileSync(join(root, "seed.sql"), "utf8")
    // Every cover the rows name is a file.
    const covers = [...seed.matchAll(/'(books\/(?:audio)?covers\/[^']+)'/g)]
    assert.ok(covers.length > 0)
    for (const [, path] of covers) assert.ok(existsSync(join(root, path)), path)
    // Every chapter of the EPUB has its text, its overlay and its sound.
    for (const chapter of ["ch1", "ch2", "ch3"]) {
      const book = join(root, "epub/OEBPS")
      assert.ok(existsSync(join(book, `text/${chapter}.xhtml`)))
      assert.ok(existsSync(join(book, `smil/${chapter}.smil`)))
      assert.ok(existsSync(join(book, `audio/${chapter}.wav`)))
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("the made-up podcasts name only files that are served, in parts too", async () => {
  // oxlint-disable-next-line storyteller/no-tmpdir
  const scratch = process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const root = mkdtempSync(join(scratch, "ui-checks-feeds-"))
  const port = 20000 + (process.pid % 20000)
  const base = `http://127.0.0.1:${port}`
  let server
  try {
    const made = spawnSync(
      process.execPath,
      [join(here, "tour-feeds.mjs"), "--out", root, "--base", base],
      { encoding: "utf8" },
    )
    assert.equal(made.status, 0, made.stderr)
    // tour.sh makes the real one on the Mac.
    writeFileSync(join(root, "tone.m4a"), "0123456789")
    server = spawn(process.execPath, [
      join(here, "tour-server.mjs"),
      root,
      String(port),
    ])
    await once(server.stdout, "data")
    for (const feed of ["harbour", "long"]) {
      const text = await (await fetch(`${base}/${feed}.xml`)).text()
      const named = [...text.matchAll(/(?:url|href)="(http:\/\/127[^"]+)"/g)]
      assert.ok(named.length > 2)
      for (const [, url] of named) {
        assert.equal((await fetch(url)).status, 200, url)
      }
    }
    const part = await fetch(`${base}/harbour-0.m4a`, {
      headers: { Range: "bytes=2-4" },
    })
    assert.equal(part.status, 206)
    assert.equal(part.headers.get("content-range"), "bytes 2-4/10")
    assert.equal(await part.text(), "234")
    assert.equal((await fetch(`${base}/nothing.xml`)).status, 404)
  } finally {
    server?.kill()
    rmSync(root, { recursive: true, force: true })
  }
})

/**
 * Runs run.sh --build in a made-up checkout where every tool is a stub. The stub for pre-install
 * rewrites package.json the way the real script does, and the `yarn` stub fails when told to.
 */
function runBuild(yarnFails) {
  // The folder `scratchPath()` in libraries/fs would give (this file does not depend on it).
  const scratch =
    // oxlint-disable-next-line storyteller/no-tmpdir
    process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const root = mkdtempSync(join(scratch, "ui-checks-build-"))
  try {
    const checkout = join(root, "repo")
    const mobile = join(checkout, "applications/mobile")
    // run.sh puts this folder (the one Maestro's installer uses) first on the PATH.
    const bin = join(root, ".maestro/bin")
    const results = join(root, "results")
    mkdirSync(join(checkout, "tools/fork/ui-checks"), { recursive: true })
    mkdirSync(join(checkout, "tools/fork"), { recursive: true })
    mkdirSync(join(mobile, "scripts"), { recursive: true })
    mkdirSync(join(mobile, "ios/App.xcworkspace"), { recursive: true })
    mkdirSync(bin, { recursive: true })
    copyFileSync(
      join(here, "run.sh"),
      join(checkout, "tools/fork/ui-checks/run.sh"),
    )
    const original =
      '{\n  "name": "mobile",\n  "devDependencies": {\n    "@storyteller-platform/web": "workspace:*"\n  }\n}\n'
    writeFileSync(join(mobile, "package.json"), original)
    const stub = (path, body) => {
      writeFileSync(path, `#!/bin/sh\n${body}\n`)
      chmodSync(path, 0o755)
    }
    stub(join(mobile, "scripts/pre-install.mjs"), `printf '{}' > package.json`)
    stub(
      join(bin, "xcrun"),
      `printf '%s\\n' '== Devices ==' '-- iOS 26.0 --' '    iPhone 17 Pro (AAAAAAAA-0000-0000-0000-000000000000) (Shutdown)'`,
    )
    stub(join(bin, "maestro"), "exit 0")
    for (const name of ["corepack", "pod", "ruby", "xcodebuild"]) {
      stub(join(bin, name), "exit 0")
    }
    // The build sees the rewritten package.json, then fails or goes on.
    stub(
      join(bin, "yarn"),
      `cp "${join(mobile, "package.json")}" "${join(root, "seen.json")}"\n${yarnFails ? "exit 1" : "exit 0"}`,
    )
    const run = spawnSync(
      "bash",
      [
        join(checkout, "tools/fork/ui-checks/run.sh"),
        "--build",
        "--results",
        results,
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          HOME: root,
          PATH: `${bin}:${process.env.PATH}`,
        },
      },
    )
    return {
      original,
      run,
      after: readFileSync(join(mobile, "package.json"), "utf8"),
      seen: readFileSync(join(root, "seen.json"), "utf8"),
      kept: existsSync(results) && readdirSync(results),
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

for (const [what, yarnFails] of [
  ["a build that works", false],
  ["a build that fails", true],
]) {
  test(`run.sh puts package.json back after ${what}`, () => {
    const { original, run, after, seen, kept } = runBuild(yarnFails)
    // The build did change the file, so the check below means something.
    assert.notEqual(seen, original, run.stdout + run.stderr)
    assert.equal(after, original, run.stdout + run.stderr)
    // Both runs end early (no app to check), so the exit code is "could not run".
    assert.equal(run.status, 2, run.stdout + run.stderr)
    // The copy of the file is kept in the results folder.
    assert.ok(kept && kept.includes("package.json.before-build"), String(kept))
  })
}

/**
 * Runs run.sh's `run_flow` alone, with a stub in place of Maestro. Returns its exit code, what
 * it printed and how long it took.
 */
function runFlowWith(maestroBody) {
  const script = readFileSync(join(here, "run.sh"), "utf8")
  const part = /^FLOW_MINUTES=.*\nrun_flow\(\) \{[^]*?\n\}\n/m.exec(script)
  assert.ok(part, "run.sh has no run_flow function")
  const scratch =
    // oxlint-disable-next-line storyteller/no-tmpdir
    process.env["STORYTELLER_SCRATCH_DIR"] || tmpdir()
  const root = mkdtempSync(join(scratch, "ui-checks-flow-"))
  try {
    mkdirSync(join(root, "bin"))
    mkdirSync(join(root, "out"))
    writeFileSync(join(root, "bin/maestro"), `#!/bin/sh\n${maestroBody}\n`)
    chmodSync(join(root, "bin/maestro"), 0o755)
    const started = Date.now()
    const run = spawnSync(
      "bash",
      [
        "-c",
        `UDID=X APP_ID=a SELECTORS=ids FEED=f HERE="$1"\n${part[0]}\nrun_flow slow "$1/out"`,
        "bash",
        root,
      ],
      {
        encoding: "utf8",
        timeout: 60000,
        env: {
          ...process.env,
          PATH: `${join(root, "bin")}:${process.env.PATH}`,
        },
      },
    )
    return { run, seconds: (Date.now() - started) / 1000 }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test("run.sh gives a flow's own exit code back", () => {
  assert.equal(runFlowWith("echo done; exit 0").run.status, 0)
  assert.equal(runFlowWith("echo failed; exit 1").run.status, 1)
})

test("run.sh stops Maestro when its driver died and it hangs", () => {
  // The real one prints this and then never ends.
  const { run, seconds } = runFlowWith(
    'echo "Device became unreachable while processing terminateApp"; sleep 600',
  )
  assert.notEqual(run.status, 0, run.stdout + run.stderr)
  assert.ok(seconds < 30, `it took ${seconds} s`)
  assert.match(run.stdout, /became unreachable/)
})

test("the folder holds no audio, keys or .env files", () => {
  for (const file of allFiles(here)) {
    const name = file.split("/").pop() ?? ""
    assert.ok(
      !/\.(mp3|m4a|wav|aac|flac|ogg|mp4|mov|p8|pem|key)$/i.test(name) &&
        !name.startsWith(".env"),
      relative(here, file),
    )
  }
})
