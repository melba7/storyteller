#!/usr/bin/env node
// Finds something on the page that duo-eyes.m wrote down, by the name VoiceOver says, by its test
// id or by its words, and prints the middle of it in the points duo-touch takes.
//
//   node duo-find.mjs TREE.json NAME     prints "X Y"; NAME#2 is the second one, in reading order
//   node duo-find.mjs TREE.json --list   prints everything on the screen that has a name
//   node duo-find.mjs TREE.json --pages  prints the pages that iOS holds, each under the last
//
// "^NAME" finds only names that start so, "^NAME$" only the whole name. A whole name counts before
// a part of one, and what a touch would reach before what is covered.
// It exits 1 when nothing on the screen has that name, and prints the names that are there.

import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()
// "^words" asks for a name that starts with the words, "^words$" for no other name.
const holds = (a, b) => {
  if (!b.startsWith("^"))
    return a.toLowerCase().includes(b.trim().toLowerCase())
  if (b.endsWith("$")) return same(a, b.slice(1, -1))
  return a.trim().toLowerCase().startsWith(b.slice(1).trim().toLowerCase())
}
const names = (node) => [node.id, node.label, node.text].filter(Boolean)

export const middle = ({ x, y, w, h }) => ({
  x: Math.round((x + w / 2) * 10) / 10,
  y: Math.round((y + h / 2) * 10) / 10,
})

/** What has a size and its middle on the screen, in reading order. */
export function onScreen(tree) {
  const { w, h } = tree.screen
  return tree.nodes
    .filter((node) => {
      const at = middle(node)
      return (
        node.w > 0 &&
        node.h > 0 &&
        at.x >= 0 &&
        at.y >= 0 &&
        at.x <= w &&
        at.y <= h
      )
    })
    .sort((a, b) => middle(a).y - middle(b).y || middle(a).x - middle(b).x)
}

/**
 * Everything called `want`, best first: reached before covered, a whole name before a part, and a
 * button before words (a tab before the title of its page).
 */
export function called(tree, want) {
  const rank = (node) => {
    const whole = names(node).some((name) => same(name, want))
    const part = whole || names(node).some((name) => holds(name, want))
    if (!part) return null
    const button =
      (Number(node.traits) & 1) === 1 || /Button/.test(node.kind ?? "")
    return (node.reached ? 0 : 4) + (whole ? 0 : 2) + (button ? 0 : 1)
  }
  return onScreen(tree)
    .map((node) => ({ node, rank: rank(node) }))
    .filter(({ rank }) => rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map(({ node }) => node)
}

/** The middle of the thing called `name`, or of the Nth one for "name#N". Null when there is none. */
export function find(tree, name) {
  const numbered = /^(.*)#(\d+)$/.exec(name)
  const all = called(tree, numbered ? numbered[1] : name)
  const node = all[numbered ? Number(numbered[2]) - 1 : 0]
  return node ? middle(node) : null
}

const line = (node) => {
  const { x, y } = middle(node)
  const said = names(node)
    .map((name) => JSON.stringify(name.slice(0, 70)))
    .join(" ")
  return `${x} ${y}  ${Math.round(node.w)}x${Math.round(node.h)}  ${node.reached ? "reached" : "covered"}  ${node.kind}  ${said}`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [, , file, want] = process.argv
  // A reader that has seen enough (head) is no error.
  process.stdout.on("error", () => process.exit(0))
  if (!file || !want) {
    process.stderr.write("duo-find.mjs TREE.json NAME | --list | --pages\n")
    process.exit(2)
  }
  let tree
  try {
    tree = JSON.parse(readFileSync(file, "utf8"))
  } catch (error) {
    process.stderr.write(`The page could not be read: ${error.message}\n`)
    process.exit(2)
  }
  const named = onScreen(tree).filter((node) => names(node).length > 0)
  if (want === "--list") {
    process.stdout.write(
      `screen ${tree.screen.w} x ${tree.screen.h}, ${named.length} names\n`,
    )
    for (const node of named) process.stdout.write(`${line(node)}\n`)
  } else if (want === "--pages") {
    for (const page of tree.pages ?? []) process.stdout.write(`${page}\n`)
  } else {
    const at = find(tree, want)
    if (at) {
      process.stdout.write(`${at.x} ${at.y}\n`)
    } else {
      const there = [...new Set(named.flatMap(names))].slice(0, 60).join(" | ")
      process.stderr.write(
        `Nothing on the screen is called "${want}". There is: ${there}\n`,
      )
      process.exit(1)
    }
  }
}
