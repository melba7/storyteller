// Tests for the tour's measuring of pages (page-measure.mjs).
// Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import { test } from "node:test"

import { problemsOn, runnerPort, tappedOn } from "./page-measure.mjs"

const BUTTON = 9
const element = (
  elementType,
  [X, Y, Width, Height],
  label = "",
  children = [],
) => ({
  elementType,
  frame: { X, Y, Width, Height },
  label,
  children,
})
const page = (...children) =>
  element(2, [0, 0, 400, 800], "", [element(4, [0, 0, 400, 800], "", children)])
const button = (at, label) => element(BUTTON, at, label)

test("the port comes from the last runner that started", () => {
  const log =
    "x [FlyingFox] starting server 127.0.0.1:50291\ny [FlyingFox] starting server 127.0.0.1:50300\n"
  assert.equal(runnerPort(log), 50300)
  assert.equal(runnerPort("nothing yet"), null)
})

test("a page with buttons of the right size has no problems", () => {
  assert.deepEqual(
    problemsOn(
      page(button([0, 0, 44, 44], "Back"), button([60, 0, 200, 50], "Play")),
    ),
    [],
  )
})

test("a small button and one without a name are found", () => {
  assert.deepEqual(problemsOn(page(button([10, 10, 30, 44], "More"))), [
    'small: button "More", 30 x 44',
  ])
  assert.deepEqual(problemsOn(page(button([10, 10, 50, 50], ""))), [
    "no name: a button, 50 x 50 at 10, 10",
  ])
})

test("two buttons that lie half on each other are found, one on top of a card is not", () => {
  assert.deepEqual(
    problemsOn(
      page(button([0, 0, 100, 50], "One"), button([50, 0, 100, 50], "Two")),
    ),
    ['over each other: "One" and "Two"'],
  )
  assert.deepEqual(
    problemsOn(
      page(
        button([0, 0, 200, 200], "Card"),
        button([100, 100, 50, 50], "Play"),
      ),
    ),
    [],
  )
})

test("a button past the edge is found, but not in a row that scrolls sideways", () => {
  const far = button([380, 0, 100, 50], "Far")
  assert.deepEqual(problemsOn(page(far)), [
    'past the edge: button "Far", 100 x 50 at 380, 0',
  ])
  const row = element(46, [0, 0, 400, 60], "", [
    far,
    button([500, 0, 100, 50], "Off the screen"),
  ])
  assert.deepEqual(problemsOn(page(row)), [])
})

test("what a list has scrolled away, the keyboard and iOS's bars are left out", () => {
  const list = element(46, [0, 100, 400, 300], "", [
    button([0, 0, 40, 40], "Above"),
    button([0, 380, 400, 60], "Cut by the edge of the list"),
  ])
  const keyboard = element(19, [0, 500, 400, 300], "", [
    button([0, 500, 30, 40], "q"),
  ])
  const { found } = tappedOn(page(list, keyboard))
  assert.deepEqual(
    found.map(({ name, whole }) => [name, whole]),
    [["Cut by the edge of the list", false]],
  )
})
