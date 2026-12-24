// LOFI-FORK: whether an iPhone Duo is open, for the reader (apple-look/fold.ts, see FORK.md).
import type { Hinge } from "expo-hinge"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { type HingeWord, restingWord, spansFold, watchHinge } from "./fold"

type Listener = (event: { hinge: Hinge | null }) => void

const phone = vi.hoisted(() => ({
  hinge: null as Hinge | null,
  listeners: new Set<Listener>(),
}))

vi.mock("expo-hinge", () => ({
  getHinge: () => phone.hinge,
  addHingeListener(listener: Listener) {
    phone.listeners.add(listener)
    return { remove: () => phone.listeners.delete(listener) }
  },
}))

const CLOSED = { width: 466, height: 678 }
const OPEN = { width: 951, height: 669 }

/** iOS calls a phone that is being closed closed at 15 degrees, and one that opens open at 137. */
function move(angle: number, status: Hinge["status"]) {
  phone.hinge = { angle, status }
  for (const listener of phone.listeners) listener({ hinge: phone.hinge })
}

describe("an iPhone Duo with a book open", () => {
  let words: HingeWord[] = []
  let stop = () => {}
  const spans = (window: { width: number; height: number }) =>
    spansFold(window, words[words.length - 1] ?? "none")

  beforeEach(() => {
    vi.useFakeTimers()
    phone.hinge = { angle: 180, status: "fullyOpen" }
    words = []
    stop = watchHinge((word) => words.push(word))
  })

  afterEach(() => {
    stop()
    expect(phone.listeners.size).toBe(0)
    vi.useRealTimers()
  })

  it("goes by the window while the hinge rests", () => {
    expect(spans(OPEN)).toBe(true)
    expect(spans({ width: 669, height: 951 })).toBe(true)
    expect(spans(CLOSED)).toBe(false)
    expect(spans({ width: 678, height: 466 })).toBe(false)
  })

  it("takes the hinge's word before the window has its new size", () => {
    move(15, "closed")
    expect(spans(OPEN)).toBe(false)
    expect(spans(CLOSED)).toBe(false)
    vi.advanceTimersByTime(5000)
    move(137, "partiallyOpen")
    expect(spans(CLOSED)).toBe(true)
    expect(spans(OPEN)).toBe(true)
  })

  it("has the closed phone's layout when the hinge's last word went missing", () => {
    move(174, "partiallyOpen")
    expect(spans(CLOSED)).toBe(false)
  })

  it("believes the window again two seconds after a word that was wrong", () => {
    move(15, "closed")
    move(23, "partiallyOpen")
    expect(spans(CLOSED)).toBe(true)
    vi.advanceTimersByTime(2000)
    expect(spans(CLOSED)).toBe(false)
  })

  it("draws the reader once for a fold and not for every degree", () => {
    for (const angle of [174, 150, 120, 90, 60, 30])
      move(angle, "partiallyOpen")
    for (const angle of [15, 8, 0]) move(angle, "closed")
    vi.advanceTimersByTime(5000)
    expect(words).toEqual(["settled", "closed", "settled"])
  })
})

describe("other devices", () => {
  it("have no fold to span, however big they are", () => {
    phone.hinge = null
    expect(spansFold({ width: 1032, height: 1376 }, restingWord())).toBe(false)
    expect(spansFold({ width: 440, height: 956 }, restingWord())).toBe(false)
  })

  it("find their hinge when iOS tells of it after the first page", () => {
    phone.hinge = null
    const first = restingWord()
    move(180, "fullyOpen")
    const words = [first]
    const stop = watchHinge((word) => words.push(word))
    expect(spansFold(OPEN, words[words.length - 1] ?? "none")).toBe(true)
    stop()
  })
})
