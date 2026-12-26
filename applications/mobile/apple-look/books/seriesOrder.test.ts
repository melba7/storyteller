// LOFI-FORK: the books of a series, one after the other (see FORK.md).
import { expect, it } from "vitest"

import { type UUID } from "@/uuid"

import { inSeriesOrder } from "./seriesOrder"

type Book = Parameters<typeof inSeriesOrder>[0][number] & { title: string }

const book = (title: string, ...series: [uuid: string, at: number | null][]) =>
  ({
    title,
    series: series.map(([uuid, position]) => ({ uuid, position })),
  }) as unknown as Book

it("puts a series in its own order, and books without a number last", () => {
  const books = [
    book("Between", ["river", 2.5]),
    book("Unknown", ["river", null]),
    book("Third", ["harbour", 1], ["river", 3]),
    book("Elsewhere", ["harbour", 2]),
    book("Alone"),
    book("First", ["river", 1]),
  ]
  expect(
    inSeriesOrder(books, "river" as UUID).map(({ title }) => title),
  ).toEqual(["First", "Between", "Third", "Unknown"])
})
