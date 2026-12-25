// Finds a port of this Mac that nothing listens on. When the helper's window is closed in the middle
// of a run, that run's server lives on. The next run on the same lane could not open its own, and
// the app showed no covers because it asked the old one.
//
//   node free-port.mjs FIRST        prints the first free one of the lane's ten ports
import { createServer } from "node:net"
import { argv, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

const PORTS_OF_A_LANE = 10

const isFree = (port) =>
  new Promise((resolve) => {
    const server = createServer()
    server.once("error", () => resolve(false))
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)))
  })

export async function freePort(first) {
  for (let port = first; port < first + PORTS_OF_A_LANE; port += 1)
    if (await isFree(port)) return port
  throw new Error(`Nothing is free from port ${first} on.`)
}

if (argv[1] === fileURLToPath(import.meta.url)) {
  try {
    stdout.write(`${await freePort(Number(argv[2]))}\n`)
  } catch (error) {
    stdout.write(`${error.message}\n`)
    exit(1)
  }
}
