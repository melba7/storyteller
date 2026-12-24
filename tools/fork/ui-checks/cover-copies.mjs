#!/usr/bin/env node
// Whether the covers were sharp. The app draws a cover from a copy in the size of its place and
// keeps that on the phone's storage. A copy that is smaller than its place makes a blurry cover,
// which is easy to miss on a picture of the page. Prints one line for each copy and exits 1 when
// one is too small.
//
//   node cover-copies.mjs DATA URL...
//
// DATA is the folder with the app's data, a URL the address of a square cover. It runs on a Mac.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readdirSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

/** The file name SDWebImage gives a cover, or its copy that fits into `width` x `height` pixels. */
export function storedName(url, width, height) {
  const { dir, name, ext } = path.posix.parse(url)
  const size = `%7B${width?.toFixed(6)},${height?.toFixed(6)}%7D`
  const key = width ? `${dir}/${name}-Thumbnail(${size},1)${ext}` : url
  return createHash("md5").update(key).digest("hex")
}

/** A cover's copies in `folder`: how many pixels wide their place is, and how many they have. */
export function coverCopies(url, folder, pixelsOf) {
  const files = new Map(
    readdirSync(folder).map((file) => [path.parse(file).name, file]),
  )
  const pixels = (stored) => pixelsOf(path.join(folder, files.get(stored)))
  const whole = storedName(url)
  const most = files.has(whole) ? pixels(whole) : Infinity
  const copies = []
  for (let place = 30; place <= 3000; place++) {
    // CoverCopyGuard.swift asks for one pixel more in height.
    for (const height of [place, place + 1]) {
      const stored = storedName(url, place, height)
      if (!files.has(stored)) continue
      const has = pixels(stored)
      copies.push({
        place,
        pixels: has,
        enough: has >= 0.9 * Math.min(place, most),
      })
    }
  }
  return copies
}

const width = (file) =>
  Number(
    /pixelWidth: (\d+)/.exec(
      execFileSync("sips", ["-g", "pixelWidth", file], { encoding: "utf8" }),
    )?.[1],
  )

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [data, ...urls] = process.argv.slice(2)
  const folder = path.join(
    data,
    "Library/Caches/com.hackemist.SDImageCache/default",
  )
  for (const url of existsSync(folder) ? urls : []) {
    for (const copy of coverCopies(url, folder, width)) {
      process.stdout.write(
        `${path.basename(url)}: ${copy.pixels} pixels for a place of ${copy.place}${copy.enough ? "" : ", TOO SMALL"}\n`,
      )
      if (!copy.enough) process.exitCode = 1
    }
  }
}
