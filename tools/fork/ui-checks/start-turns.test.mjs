import assert from "node:assert/strict"
import { test } from "node:test"

import { readStart, summary } from "./start-turns.mjs"

const line = (turn, from, marks, native = {}) =>
  `base ${turn} ${from} ${JSON.stringify({ ...native, marks })}`

test("a start counts from the launch, and the first of two marks of one name counts", () => {
  const { label, turn, at } = readStart(
    line(
      2,
      1000,
      [
        ["first-module", 3400],
        ["draws", 3500],
        ["draws", 3900],
      ],
      { bundle: 3390, started: null },
    ),
  )
  assert.equal(label, "base")
  assert.equal(turn, "2")
  assert.deepEqual(at, { bundle: 2390, "first-module": 2400, draws: 2500 })
})

test("a start without marks counts for nothing", () => {
  assert.equal(readStart("base 1 1000 ").at, null)
})

test("the medians stand in the order in which the marks were reached", () => {
  const starts = [
    line(1, 0, [
      ["a", 100],
      ["b", 300],
    ]),
    line(2, 0, [
      ["a", 120],
      ["b", 900],
    ]),
    line(3, 0, [
      ["a", 110],
      ["b", 310],
    ]),
    "base 4 0 ",
  ].map(readStart)
  assert.deepEqual(
    summary(starts).map(({ name, median, lowest, highest }) => [
      name,
      median,
      lowest,
      highest,
    ]),
    [
      ["a", 110, 100, 120],
      ["b", 310, 300, 900],
    ],
  )
})
