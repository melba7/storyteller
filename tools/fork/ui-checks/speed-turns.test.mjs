import assert from "node:assert/strict"
import { test } from "node:test"

import { parse, parts } from "./speed-read.mjs"
import { begins, byName, say } from "./speed-turns.mjs"

/** One touch: a button dims at once, the page starts to come after `wait` ms and needs 300 more. */
const touch = (start, wait) =>
  [
    [0, 0, 0.8, 1],
    [30, 0.01, 0.8, 0],
    [wait, 0.3, 0.6, 0],
    [wait + 300, 0.2, 0, 0],
    [1900, 0, 0, 0],
  ]
    .map(([at, changed, unlike, down]) =>
      [start + at / 1000, changed, unlike, down].join(" "),
    )
    .join("\n")

test("a button that dims is not the page that comes", () => {
  const [part] = parts(parse(touch(0, 400)))
  assert.equal(begins(part), 400)
})

test("a touch that brought nothing has no beginning", () => {
  const [part] = parts(parse("0 0 0 1\n0.1 0.01 0 0"))
  assert.equal(begins(part), null)
})

test("the touches of a film go round by their names", () => {
  const film = [touch(0, 400), touch(2, 100), touch(4, 500), touch(6, 120)]
  const found = byName(parse(film.join("\n")), ["show", "back"])
  assert.deepEqual(
    found.show.map((one) => one.begins),
    [400, 500],
  )
  assert.deepEqual(
    found.back.map((one) => [one.begins, one.page]),
    [
      [100, 400],
      [120, 420],
    ],
  )
})

test("a field is said with its middle, its lowest and its highest", () => {
  const all = [{ page: 410 }, { page: 380 }, { page: null }, { page: 455 }]
  assert.equal(say("page", all), "page   410 (380 to 455)")
  assert.equal(say("page", [{ page: null }]), "page none")
})
