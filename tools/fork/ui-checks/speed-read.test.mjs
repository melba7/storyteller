import assert from "node:assert/strict"
import { test } from "node:test"

import {
  dropped,
  median,
  parse,
  parts,
  settle,
  settleFromChange,
  settleFromLight,
} from "./speed-read.mjs"

// A film at 60 pictures a second: still, a touch at 0.5 s, the page there at 0.7 s, still at 0.9 s.
const film = () => {
  const lines = []
  for (let i = 0; i < 90; i++) {
    const t = i / 60
    const touch = i === 30 ? 1 : 0
    const moving = i >= 33 && i < 54
    const unlike = i < 30 ? 0 : i < 42 ? 0.6 : i < 54 ? 0.05 : 0
    lines.push(
      `${t.toFixed(4)} ${moving ? 0.3 : 0} ${unlike} ${touch} 10 10 10 10`,
    )
  }
  return lines.join("\n")
}

test("the lines of film-frames become pictures in the order of their time", () => {
  const frames = parse(
    "0.0333 0.5 0.2 1 9 9 9 9\n0.0000 0 0.9 0 9 9 9 9\nnot a line\n",
  )
  assert.deepEqual(frames, [
    { t: 0, changed: 0, unlike: 0.9, touch: false },
    { t: 0.0333, changed: 0.5, unlike: 0.2, touch: true },
  ])
})

test("a touch is answered, then the page is there, then it stands still", () => {
  const [part] = parts(parse(film()))
  assert.deepEqual(settle(part), { first: 50, page: 200, still: 400 })
})

test("a page that never comes to rest says so", () => {
  const frames = parse("0 0 0.5 1\n0.1 0.4 0.5 0\n0.2 0.4 0.3 0\n")
  assert.deepEqual(settle(parts(frames)[0]), {
    first: 100,
    page: null,
    still: null,
  })
})

test("a film is cut at its touches, and what is before the first one is left out", () => {
  const frames = parse("0 0 0 0\n0.1 0 0 1\n0.2 0.3 0 0\n0.3 0 0 1\n")
  assert.deepEqual(
    parts(frames).map((part) => part.map((frame) => frame.t)),
    [[0.1, 0.2], [0.3]],
  )
})

test("without a touch the time counts from the first change", () => {
  const frames = parse(
    "0 0 0.9 0\n1 0 0.9 0\n1.5 0.5 0.9 0\n1.8 0.5 0.05 0\n2.4 0.01 0 0\n3 0 0 0\n",
  )
  assert.deepEqual(settleFromChange(frames), {
    first: 0,
    page: 300,
    still: 900,
  })
  assert.deepEqual(settleFromChange(parse("0 0 0 0\n1 0 0 0\n")), {
    first: null,
    page: null,
    still: null,
  })
})

test("gaps between the pictures of a scroll are dropped pictures", () => {
  const times = [0, 1, 2, 3, 6, 7, 8, 12].map((n) => n / 60)
  const part = parse(
    times.map((t, i) => `${t} 0.5 0.5 ${i === 0 ? 1 : 0}`).join("\n"),
  )
  assert.deepEqual(dropped(part, 1), { pictures: 8, dropped: 5, longest: 67 })
  assert.deepEqual(dropped(part, 0.06), {
    pictures: 4,
    dropped: 0,
    longest: 17,
  })
})

test("the median comes with the lowest and the highest", () => {
  assert.deepEqual(median([455, 380, 410]), {
    median: 410,
    lowest: 380,
    highest: 455,
  })
  assert.deepEqual(median([100, 200, NaN]), {
    median: 150,
    lowest: 100,
    highest: 200,
  })
  assert.equal(median([]), null)
})

test("a screen that was off counts from its light", () => {
  const frames = parse(
    "0 0 1 0\n0.9 0 1 0\n1.2 0 1 0\n1.6 0.4 0.05 0\n1.9 0.04 0 0\n2.5 0 0 0\n",
  )
  assert.deepEqual(settleFromLight(frames), {
    first: 700,
    page: 700,
    still: 1000,
  })
  assert.deepEqual(settleFromLight(parse("0 0 0 0\n")), {
    first: null,
    page: null,
    still: null,
  })
})
