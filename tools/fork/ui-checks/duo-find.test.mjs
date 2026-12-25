import assert from "node:assert/strict"
import { test } from "node:test"

import { called, find, middle, onScreen } from "./duo-find.mjs"

const node = (over) => ({
  label: "",
  id: "",
  text: "",
  reached: true,
  x: 0,
  y: 0,
  w: 100,
  h: 40,
  ...over,
})
const tree = {
  screen: { w: 951, h: 669 },
  nodes: [
    node({ label: "Library", x: 880, y: 400, w: 60, h: 50 }),
    node({ text: "Library", x: 20, y: 60, w: 120, h: 40 }),
    node({
      label: "The Harbour Log, 3h ago",
      id: "row-1",
      reached: false,
      x: 20,
      y: 200,
      w: 400,
      h: 80,
    }),
    node({ label: "Off the screen", x: 20, y: 900 }),
    node({ label: "No size", w: 0 }),
  ],
}

test("the middle of a thing is where a finger goes", () => {
  assert.deepEqual(middle({ x: 20, y: 200, w: 400, h: 80 }), { x: 220, y: 240 })
})

test("only things with a size and their middle on the screen count, in reading order", () => {
  assert.deepEqual(
    onScreen(tree).map((found) => found.label || found.text),
    ["Library", "The Harbour Log, 3h ago", "Library"],
  )
})

test("a name is a label, an id or words, whole or in part, in any case", () => {
  assert.equal(called(tree, "library").length, 2)
  assert.equal(called(tree, "harbour")[0].id, "row-1")
  assert.equal(called(tree, "row-1")[0].id, "row-1")
  assert.deepEqual(called(tree, "Off the screen"), [])
})

test("find gives the middle, and #2 the second thing called so", () => {
  assert.deepEqual(find(tree, "Library"), { x: 80, y: 80 })
  assert.deepEqual(find(tree, "Library#2"), { x: 910, y: 425 })
  assert.equal(find(tree, "Library#3"), null)
  assert.equal(find(tree, "nothing"), null)
})

test("^ asks for the start of a name", () => {
  const page = {
    screen: { w: 400, h: 800 },
    nodes: [
      node({ label: "Play 1. The boat", traits: 1, x: 10, y: 20 }),
      node({ label: "1. The boat, 5h ago", x: 10, y: 100 }),
    ],
  }
  assert.deepEqual(find(page, "1. The"), { x: 60, y: 40 })
  assert.deepEqual(find(page, "^1. The"), { x: 60, y: 120 })
})

test("^ and $ ask for the whole name", () => {
  const player = node({ label: "Back 10 seconds", x: 10, y: 700 })
  const page = { screen: { w: 400, h: 800 }, nodes: [player] }
  assert.deepEqual(find(page, "^Back"), { x: 60, y: 720 })
  assert.equal(find(page, "^Back$"), null)
  page.nodes.push(node({ label: "Back", x: 10, y: 20 }))
  assert.deepEqual(find(page, "^Back$"), { x: 60, y: 40 })
})

test("a button comes before words with the same name", () => {
  const page = {
    screen: { w: 400, h: 800 },
    nodes: [
      node({ text: "New", x: 10, y: 20 }),
      node({ label: "New", kind: "_UITabButton", x: 300, y: 700 }),
    ],
  }
  assert.deepEqual(find(page, "New"), { x: 350, y: 720 })
})
