// Serves the picture tour's made-up podcasts to the simulator on this Mac (see tour.sh). The audio
// player asks for parts of a file, which Python's own server cannot give.
//
//   node tour-server.mjs DIR PORT
import { createReadStream, statSync } from "node:fs"
import { createServer } from "node:http"
import { basename, extname, join } from "node:path"
import { argv, stdout } from "node:process"

const [dir, port] = argv.slice(2)
const TYPES = {
  ".xml": "application/rss+xml",
  ".png": "image/png",
  ".m4a": "audio/mp4",
  ".json": "application/json",
  ".vtt": "text/vtt",
}

createServer((request, response) => {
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
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "")
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
  response.writeHead(range ? 206 : 200, {
    "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
    "Content-Length": end - start + 1,
    "Accept-Ranges": "bytes",
    ...(range && { "Content-Range": `bytes ${start}-${end}/${size}` }),
  })
  if (request.method === "HEAD") response.end()
  else createReadStream(file, { start, end }).pipe(response)
}).listen(Number(port), "127.0.0.1", () => {
  stdout.write(`Serving ${dir} on port ${port}.\n`)
})
