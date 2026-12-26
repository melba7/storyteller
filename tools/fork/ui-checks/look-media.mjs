// Makes the pictures and sounds of look.sh's library (see README.md), once for each state of the
// files that describe them: about a hundred covers take a while to draw. They are kept in a folder
// for things that can be made again.
import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"

import { bookMedia } from "./look-books.mjs"
import { CHAPTER_SECONDS, soundNames } from "./look-epub.mjs"
import { run } from "./look-phone.mjs"
import { showMedia, SOUND_SECONDS } from "./look-shows.mjs"
import { wav } from "./made-media.mjs"

const SOURCES = [
  "look-books",
  "look-covers",
  "look-draw",
  "look-epub",
  "look-flat",
  "look-lamp",
  "look-media",
  "look-shows",
  "look-titles",
  "made-media",
]

/** One voice at 8000 steps a second: nobody listens, but the player has to know how long it is. */
function silence(seconds, file) {
  writeFileSync(`${file}.wav`, wav(seconds * 8000, 8000))
  run("afconvert", ["-f", "m4af", "-d", "alac", `${file}.wav`, file])
  rmSync(`${file}.wav`)
}

const finished = (program, words) =>
  new Promise((done, failed) => {
    spawn(program, words, { stdio: "ignore" })
      .on("error", failed)
      .on("exit", (code) =>
        code === 0
          ? done()
          : failed(new Error(`${program} ended with ${code}`)),
      )
  })

/** Draws every SVG of the folder as a JPEG beside it. sips is the Mac's own, and four at once are quick. */
async function draw(folder) {
  const names = readdirSync(folder).filter((name) => name.endsWith(".svg"))
  const heaps = [0, 1, 2, 3]
    .map((n) => names.filter((_, at) => at % 4 === n))
    .filter((heap) => heap.length > 0)
  const made = join(folder, "made")
  mkdirSync(made)
  await Promise.all(
    heaps.map((heap) =>
      finished("sips", [
        "-s",
        "format",
        "jpeg",
        "-s",
        "formatOptions",
        "85",
        ...heap.map((name) => join(folder, name)),
        "--out",
        made,
      ]),
    ),
  )
  for (const name of readdirSync(made))
    renameSync(join(made, name), join(folder, name.replace(/\.\w+$/, ".jpg")))
  for (const name of names) {
    if (!existsSync(join(folder, name.replace(".svg", ".jpg"))))
      throw new Error(`${name} was not drawn.`)
    rmSync(join(folder, name))
  }
  rmSync(made, { recursive: true })
}

/**
 * The folder with `books/` (covers), `feeds/` (covers), `sound.m4a` (one silent episode) and
 * `lamp.epub`. Two lanes may make it at the same time: each works in a folder of its own, and the
 * first one to be ready is kept.
 */
export async function media(here, cache) {
  const mark = createHash("sha256")
  for (const name of SOURCES)
    mark.update(readFileSync(join(here, `${name}.mjs`)))
  const folder = join(cache, `look-media-${mark.digest("hex").slice(0, 12)}`)
  if (existsSync(folder)) return folder
  const work = `${folder}.${process.pid}`
  for (const [path, content] of Object.entries({
    ...bookMedia(),
    ...showMedia(),
  })) {
    mkdirSync(dirname(join(work, path)), { recursive: true })
    writeFileSync(join(work, path), content)
  }
  for (const part of [
    "books/covers",
    "books/audiocovers",
    "feeds",
    "epub/OEBPS/images",
  ])
    await draw(join(work, part))
  silence(SOUND_SECONDS, join(work, "sound.m4a"))
  const audio = join(work, "epub/OEBPS/audio")
  mkdirSync(audio, { recursive: true })
  const [first, ...rest] = soundNames()
  silence(CHAPTER_SECONDS, join(audio, first))
  for (const name of rest) copyFileSync(join(audio, first), join(audio, name))
  run("zip", ["-q", "-X", "-0", "../lamp.epub", "mimetype"], {
    cwd: join(work, "epub"),
  })
  run("zip", ["-q", "-X", "-r", "../lamp.epub", "META-INF", "OEBPS"], {
    cwd: join(work, "epub"),
  })
  rmSync(join(work, "epub"), { recursive: true })
  if (existsSync(folder)) rmSync(work, { recursive: true })
  else renameSync(work, folder)
  return folder
}
