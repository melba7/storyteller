// Gives duo-steps.sh the library of look.sh (books, podcasts, playlists, downloads, a queue), where
// its own has only podcasts.
//
//   node steps-library.mjs fill UDID PORT IDS.json [fresh]   puts app and library on the simulator
//   node steps-library.mjs way IDS.json PAGE                 the links to a page of look-pages.mjs
//
// The app is LOOK_APP. A library that an earlier run left there is used again, as in look.sh.
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, env, exit, stdout } from "node:process"
import { setTimeout as wait } from "node:timers/promises"
import { fileURLToPath } from "node:url"

import { Library } from "./look-library.mjs"
import { media } from "./look-media.mjs"
import { PAGES, wayTo } from "./look-pages.mjs"
import { run, simctl } from "./look-phone.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const [what, ...words] = argv.slice(2)

if (what === "way") {
  const [file, name] = words
  const page = PAGES.find((one) => one.name === name)
  if (!page) {
    stdout.write(`look-pages.mjs has no page called ${name}.\n`)
    exit(1)
  }
  const ids = JSON.parse(readFileSync(file, "utf8"))
  for (const link of wayTo(page, ids, null)) stdout.write(`${link}\n`)
  exit(0)
}

const [udid, port, file, fresh] = words
const { LOOK_APP: APP, TMPDIR: CACHE = "/tmp" } = env
if (what !== "fill" || !file || !existsSync(join(APP ?? "", "Info.plist"))) {
  stdout.write("See the top of steps-library.mjs.\n")
  exit(2)
}
const app = run("/usr/libexec/PlistBuddy", [
  "-c",
  "Print :CFBundleIdentifier",
  join(APP, "Info.plist"),
]).trim()
const end = () => {
  try {
    simctl("terminate", udid, app)
  } catch {
    // It was not running.
  }
}
const library = new Library({
  udid,
  app,
  made: await media(HERE, CACHE),
  served: join(CACHE, `look-served-${port}`),
  base: `http://127.0.0.1:${port}`,
})
end()
let ids = fresh ? null : library.kept(HERE)
if (ids) library.install(APP, false)
else {
  library.install(APP, true)
  simctl("launch", udid, app)
  await library.tables()
  await wait(1500)
  end()
  library.charts()
  ids = library.fill()
  simctl("launch", udid, app)
  await wait(8000)
  ids.lamp = await library.takeBook()
  await wait(1500)
  end()
  library.keep(HERE, ids)
}
library.read(ids.lamp)
writeFileSync(file, JSON.stringify(ids))
stdout.write("The library of look.sh is in the app.\n")
