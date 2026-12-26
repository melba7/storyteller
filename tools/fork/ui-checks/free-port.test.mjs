import assert from "node:assert/strict"
import { createServer } from "node:net"
import { test } from "node:test"

import { freePort } from "./free-port.mjs"

const listen = (port) =>
  new Promise((resolve, reject) => {
    const server = createServer()
    server.once("error", reject)
    server.listen(port, "127.0.0.1", () => resolve(server))
  })

test("a port that a run left busy is passed over", async () => {
  const left = await listen(0)
  const { port } = left.address()
  try {
    const free = await freePort(port)
    assert.ok(free > port && free < port + 10)
  } finally {
    left.close()
  }
})

test("a free port is taken as it is", async () => {
  const server = await listen(0)
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  assert.equal(await freePort(port), port)
})
