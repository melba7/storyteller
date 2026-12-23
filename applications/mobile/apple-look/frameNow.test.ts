// LOFI-FORK: tests for the window's frame at the moment it gets a new size (see FORK.md).
import { describe, expect, it } from "vitest"

import { type Frame, frameNow, sizeOf } from "./frameNow"

/** An iPhone Duo's two screens, with its strip of buttons at the right. */
const closed: Frame = { width: 466, height: 678, left: 0, right: 84 }
const open: Frame = { width: 951, height: 669, left: 0, right: 84 }

const seen = (...frames: Frame[]) =>
  new Map(frames.map((frame) => [sizeOf(frame), frame]))

describe("frameNow", () => {
  it("is what iOS told, once it is about the size the window has", () => {
    const turned = { ...open, left: 84, right: 0 }
    expect(frameNow(open, turned, seen(open))).toBe(turned)
  })

  it("is what iOS told the last time the window had this size", () => {
    expect(frameNow(open, closed, seen(open, closed))).toBe(open)
    expect(frameNow(closed, open, seen(open, closed))).toBe(closed)
  })

  it("keeps an iPhone Duo's strip where it is when the phone opens for the first time", () => {
    const { width, height } = open
    expect(frameNow({ width, height }, closed, seen(closed))).toEqual(open)
  })

  it("waits for iOS when an iPhone is turned for the first time", () => {
    const upright = { width: 402, height: 874, left: 0, right: 0 }
    const onItsSide = { width: 874, height: 402 }
    expect(frameNow(onItsSide, upright, seen(upright))).toBe(upright)
  })
})
