// LOFI-FORK: the tags as tiles in Books' Search (see FORK.md).
import { describe, expect, it } from "vitest"

import { CATEGORY_COLORS } from "@/modules/podcasts/categoryColors"

import { tagTiles } from "./tagTiles"

type Books = Parameters<typeof tagTiles>[0]

const library = (...books: string[][]) =>
  books.map((names) => ({
    tags: names.map((name) => ({ uuid: name, name })),
  })) as unknown as Books

describe("tagTiles", () => {
  it("shows the tags with the most books first, and those with as many by name", () => {
    const tiles = tagTiles(
      library(["Winter", "Fantasy"], ["Slow burn", "Fantasy"], ["Loved it"]),
    )
    expect(tiles.map(({ name, count }) => `${name} ${count}`)).toEqual([
      "Fantasy 2",
      "Loved it 1",
      "Slow burn 1",
      "Winter 1",
    ])
  })

  it("shows none where there are fewer than four, and at most sixteen", () => {
    expect(tagTiles([])).toEqual([])
    expect(tagTiles(library(["a", "b", "c"]))).toEqual([])
    const many = Array.from({ length: 40 }, (_, index) => `tag ${index}`)
    expect(tagTiles(library(many))).toHaveLength(16)
  })

  it("gives each its own colour of the podcast categories", () => {
    const many = Array.from({ length: 16 }, (_, index) => `tag ${index}`)
    const colors = tagTiles(library(many)).map(({ color }) => color)
    expect(new Set(colors).size).toBe(16)
    for (const color of colors) expect(CATEGORY_COLORS[color]).toBeDefined()
  })

  it("has a symbol for a word that is known, and none for another", () => {
    const symbols = Object.fromEntries(
      tagTiles(
        library(["Science Fiction", "Popular science", "Sea stories", "2024"]),
      ).map(({ name, symbol }) => [name, symbol]),
    )
    expect(symbols).toEqual({
      "Science Fiction": "moon.stars.fill",
      "Popular science": "atom",
      "Sea stories": "water.waves",
      "2024": undefined,
    })
  })
})
