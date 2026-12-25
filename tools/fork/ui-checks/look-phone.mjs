// The simulators of look.sh (see README.md): each lane has an iPhone Duo and an ordinary iPhone of
// its own, made when they are missing, and only one of the two runs at a time. Simulators that are
// not named for the lane are never touched.
import { execFileSync, spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { env } from "node:process"
import { createInterface } from "node:readline"
import { setTimeout as wait } from "node:timers/promises"

/** Runs a Mac program and gives back what it wrote. */
export function run(program, words, options = {}) {
  return execFileSync(program, words, {
    encoding: "utf8",
    maxBuffer: 64 << 20,
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  })
}
export const simctl = (...words) => run("xcrun", ["simctl", ...words])
const quietly = (work) => {
  try {
    return work()
  } catch {
    return null
  }
}

const NAMES = { duo: "Duo", iphone: "iPhone" }

function devices() {
  const { devices: all } = JSON.parse(
    simctl("list", "devices", "available", "--json"),
  )
  return Object.values(all).flat()
}

/** The newest ordinary iPhone that this Xcode can make: "iPhone 18 Pro". */
function newestPhone() {
  const { devicetypes } = JSON.parse(simctl("list", "devicetypes", "--json"))
  const number = ({ name }) => Number(/^iPhone (\d+) Pro$/.exec(name)?.[1] ?? 0)
  return devicetypes.sort((a, b) => number(b) - number(a))[0].name
}

/** The id of the lane's phone of this kind, running. The lane's other phone is shut down. */
export function phoneOf(lane, kind) {
  const mine = (other) => `${lane} ${NAMES[other]}`
  const find = (other) => devices().find(({ name }) => name === mine(other))
  if (!find(kind))
    simctl("create", mine(kind), kind === "duo" ? "iPhone Duo" : newestPhone())
  const rest = find(kind === "duo" ? "iphone" : "duo")
  if (rest?.state === "Booted") simctl("shutdown", rest.udid)
  const { udid } = find(kind)
  boot(udid)
  return udid
}

function boot(udid) {
  quietly(() => simctl("boot", udid))
  simctl("bootstatus", udid, "-b")
}

/** The size of the screen of an ordinary iPhone, "1206x2622". */
export function screenOf(udid) {
  const size = /Pixel Size: \{(\d+), (\d+)\}/.exec(
    simctl("io", udid, "enumerate"),
  )
  return size.slice(1).join("x")
}

/** Sets the letters, the look and the clock. iOS reads Bold Text only when it starts. */
export function dress(udid, { bold, size }, look) {
  const letters = ["com.apple.Accessibility", "EnhancedTextLegibilityEnabled"]
  const now =
    quietly(() =>
      simctl("spawn", udid, "defaults", "read", ...letters),
    )?.trim() === "1"
  if (now !== bold) {
    simctl(
      "spawn",
      udid,
      "defaults",
      "write",
      ...letters,
      "-bool",
      String(bold),
    )
    simctl("shutdown", udid)
    boot(udid)
  }
  // iOS explains its keyboard once, over the page that has it.
  simctl(
    "spawn",
    udid,
    "defaults",
    "write",
    "com.apple.keyboard.preferences",
    "DidShowContinuousPathIntroduction",
    "-bool",
    "true",
  )
  simctl("ui", udid, "content_size", size)
  simctl("ui", udid, "appearance", look)
  simctl(
    "status_bar",
    udid,
    "override",
    "--time",
    "9:41",
    "--batteryState",
    "charged",
    "--batteryLevel",
    "100",
  )
}

/** iOS asks before a link opens an app, unless the answer is already written down. */
export function allowLinks(udid, app) {
  simctl(
    "spawn",
    udid,
    "defaults",
    "write",
    "com.apple.launchservices.schemeapproval",
    "com.apple.CoreSimulator.CoreSimulatorBridge-->storyteller",
    "-string",
    app,
  )
}

/** Builds look-sim once for each state of its files, in the folder for things that can be made again. */
export function buildHands(here, cache) {
  const files = [
    "look-sim.m",
    "look-hands.m",
    "look-eyes.m",
    "duo-hinge.m",
  ].map((name) => join(here, name))
  const mark = createHash("sha256")
    .update(files.map((file) => readFileSync(file, "utf8")).join(""))
    .digest("hex")
  const program = join(cache, `look-sim-${mark.slice(0, 12)}`)
  if (!existsSync(program)) {
    const frameworks = [
      "Foundation",
      "IOSurface",
      "CoreGraphics",
      "ImageIO",
    ].flatMap((name) => ["-framework", name])
    run("clang", [
      "-O2",
      "-fobjc-arc",
      ...frameworks,
      "-o",
      `${program}.${process.pid}`,
      files[0],
    ])
    run("mv", [`${program}.${process.pid}`, program])
  }
  return program
}

/** look-sim on one phone: `await hands.do({ open: … })` gives its answer. */
export class Hands {
  constructor(program, udid) {
    const developer = env.DEVELOPER_DIR ?? run("xcode-select", ["-p"]).trim()
    this.program = spawn(program, [udid], {
      env: { ...env, DEVELOPER_DIR: developer },
      stdio: ["pipe", "pipe", "inherit"],
    })
    this.waiting = []
    createInterface({ input: this.program.stdout }).on("line", (line) =>
      this.waiting.shift()?.(JSON.parse(line)),
    )
    this.program.on("exit", (code) => {
      for (const answer of this.waiting.splice(0))
        answer({ error: `look-sim ended (${code})` })
      this.ended = true
    })
  }

  do(order) {
    if (this.ended) return Promise.resolve({ error: "look-sim is not running" })
    return new Promise((answer) => {
      this.waiting.push(answer)
      this.program.stdin.write(`${JSON.stringify(order)}\n`)
    })
  }

  async end() {
    await this.do({ flush: true })
    this.program.stdin.end()
  }
}

/** Waits until `ready` says so, or gives up after so many seconds. */
export async function until(what, seconds, ready) {
  const end = Date.now() + seconds * 1000
  while (!ready()) {
    if (Date.now() > end)
      throw new Error(`${what} did not happen in ${seconds} seconds.`)
    await wait(150)
  }
}
