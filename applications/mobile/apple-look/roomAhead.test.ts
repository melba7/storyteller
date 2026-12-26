import { beforeEach, describe, expect, it } from "vitest"

import { type Room } from "./foldRules"
import {
  type KnownSides,
  type Told,
  nextRoom,
  rememberSides,
} from "./roomAhead"

const CLOSED = { width: 466, height: 678, left: 0, right: 84 }
const OPEN = { width: 951, height: 669, left: 0, right: 84 }
const LYING = { width: 678, height: 466, left: 84, right: 0 }

const sizeOf = ({ width, height }: Room) => ({ width, height })
const standing = (room: Room): Told => ({
  size: sizeOf(room),
  frame: room,
  room,
})

describe("the room of a window that is being opened", () => {
  let known: KnownSides
  beforeEach(() => {
    known = new Map()
    rememberSides(known, CLOSED)
  })

  it("waits for the safe area the first time", () => {
    const sized = nextRoom(standing(CLOSED), sizeOf(OPEN), CLOSED, known)
    expect(sized.room).toEqual(CLOSED)
    expect(nextRoom(sized, sizeOf(OPEN), OPEN, known).room).toEqual(OPEN)
  })

  it("is there with the window's size from the second time on", () => {
    rememberSides(known, OPEN)
    const sized = nextRoom(standing(CLOSED), sizeOf(OPEN), CLOSED, known)
    expect(sized.room).toEqual(OPEN)
    // The safe area says the same later: the same object, so no page is drawn again.
    expect(nextRoom(sized, sizeOf(OPEN), OPEN, known).room).toBe(sized.room)
  })

  it("does not step back when the size is told after the safe area", () => {
    rememberSides(known, OPEN)
    const framed = nextRoom(standing(CLOSED), sizeOf(CLOSED), OPEN, known)
    expect(framed.room).toEqual(OPEN)
    expect(nextRoom(framed, sizeOf(OPEN), OPEN, known).room).toBe(framed.room)
  })

  it("is the old one again when the phone is closed before the safe area said a word", () => {
    rememberSides(known, OPEN)
    const sized = nextRoom(standing(CLOSED), sizeOf(OPEN), CLOSED, known)
    expect(nextRoom(sized, sizeOf(CLOSED), CLOSED, known).room).toEqual(CLOSED)
  })

  it("follows the safe area when it says something else than last time", () => {
    rememberSides(known, OPEN)
    const sized = nextRoom(standing(CLOSED), sizeOf(OPEN), CLOSED, known)
    const other = { ...OPEN, left: 84, right: 0 }
    expect(nextRoom(sized, sizeOf(OPEN), other, known).room).toEqual(other)
  })

  it("is not guessed for a window that had its strip at both sides", () => {
    rememberSides(known, LYING)
    rememberSides(known, LYING)
    const turn = () =>
      nextRoom(standing(CLOSED), sizeOf(LYING), CLOSED, known).room
    expect(turn()).toEqual(LYING)
    rememberSides(known, { ...LYING, left: 0, right: 84 })
    expect(turn()).toEqual(CLOSED)
    rememberSides(known, LYING)
    expect(turn()).toEqual(CLOSED)
  })

  it("changes nothing when nothing is told", () => {
    const told = standing(CLOSED)
    expect(nextRoom(told, sizeOf(CLOSED), CLOSED, known)).toBe(told)
  })
})
