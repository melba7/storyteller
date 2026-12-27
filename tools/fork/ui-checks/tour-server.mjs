// Serves the made-up podcasts of the picture tour and of look.sh to the simulator on this Mac. The
// audio player asks for parts of a file, which Python's own server cannot give.
//
//   node tour-server.mjs DIR PORT [MARK]
//
// With a MARK, every file carries it as its ETag, and whoever sends it along is told that nothing
// has changed. look.sh fills the app with all episodes at once, so the feeds need not be read again.
//
// A file "net" in the folder is the line to it: a number is the kilobytes a second a sound comes
// with, and "off" gives no answer and ends what is on its way (the step net= of duo-steps.sh).
import { createReadStream, readFileSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { basename, extname, join } from "node:path"
import { argv, stdout } from "node:process"
import { setTimeout as wait } from "node:timers/promises"

const [dir, port, mark] = argv.slice(2)
const TYPES = {
  ".xml": "application/rss+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".m4a": "audio/mp4",
  ".json": "application/json",
  ".vtt": "text/vtt",
}

function net() {
  try {
    return readFileSync(join(dir, "net"), "utf8").trim()
  } catch {
    return ""
  }
}

/** Sends the bytes four times a second, as fast as the line is at that moment. */
async function sendOnSlowLine(bytes, response) {
  let at = 0
  while (at < bytes.length && !response.destroyed) {
    const line = net()
    if (line === "off") {
      response.destroy()
      return
    }
    const next = line ? at + Math.ceil(Number(line) * 256) : bytes.length
    response.write(bytes.subarray(at, next))
    at = next
    await wait(250)
  }
  response.end()
}

createServer((request, response) => {
  if (net() === "off") {
    request.socket.destroy()
    return
  }
  // What the app sends, like a reader's place for the book server, is thanked for and forgotten.
  if (request.method !== "GET" && request.method !== "HEAD") {
    request.resume()
    response.writeHead(204).end()
    return
  }
  // Every episode plays the one sound that was made. Only names directly in the folder are served.
  const name = basename(new URL(request.url, "http://localhost").pathname)
  const file = join(dir, extname(name) === ".m4a" ? "tone.m4a" : name)
  let size
  try {
    size = statSync(file).size
  } catch {
    response.writeHead(404).end()
    return
  }
  const tag = mark && `"${mark}"`
  if (tag && request.headers["if-none-match"] === tag) {
    response.writeHead(304, { ETag: tag }).end()
    return
  }
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "")
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
  response.writeHead(range ? 206 : 200, {
    "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
    "Content-Length": end - start + 1,
    "Accept-Ranges": "bytes",
    ...(range && { "Content-Range": `bytes ${start}-${end}/${size}` }),
    ...(tag && { ETag: tag }),
  })
  if (request.method === "HEAD") response.end()
  else if (net() && extname(file) === ".m4a")
    void sendOnSlowLine(readFileSync(file).subarray(start, end + 1), response)
  else createReadStream(file, { start, end }).pipe(response)
}).listen(Number(port), "127.0.0.1", () => {
  stdout.write(`Serving ${dir} on port ${port}.\n`)
})
