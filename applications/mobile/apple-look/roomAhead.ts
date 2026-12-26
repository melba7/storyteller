// LOFI-FORK: the room of a window whose sides iOS has not told yet (see FORK.md). Pure, so it is
// tested without a phone.
//
// While an iPhone Duo is opened or closed, React Native says the window's new size at once, but the
// safe area says what iOS keeps free at its sides only when the window begins to slide. A page that
// waits for it changes its layout under one's eyes. The sides are the same every time the window has
// that size, so they are remembered.
import { type Room } from "./foldRules"

type Size = Pick<Room, "width" | "height">

/** The sides that windows had, by their size. Null when a size was seen with different ones. */
export type KnownSides = Map<string, Pick<Room, "left" | "right"> | null>

/** What was told last, and the room that a page is laid out with. */
export interface Told {
  /** The window's size, from React Native. */
  size: Size
  /** The window's size and sides, from the safe area. */
  frame: Room
  room: Room
}

const keyOf = ({ width, height }: Size) => `${width} x ${height}`

export const sameSize = (a: Size, b: Size) =>
  a.width === b.width && a.height === b.height

const sameRoom = (a: Room, b: Room) =>
  sameSize(a, b) && a.left === b.left && a.right === b.right

/**
 * Remembers the sides of a window that stands still. A closed Duo on its side has the strip at the
 * left or at the right, and so have the halves of Split View. Nobody knows ahead which it will be,
 * so a size that was seen with both waits for the safe area.
 */
export function rememberSides(known: KnownSides, frame: Room): void {
  const { left, right } = frame
  const before = known.get(keyOf(frame))
  const isNew = before === undefined
  const isSame = before?.left === left && before.right === right
  known.set(keyOf(frame), isNew || isSame ? { left, right } : null)
}

function roomFor(was: Told, size: Size, frame: Room, known: KnownSides): Room {
  // What the safe area says is right, also when React Native's size comes after it.
  if (!sameRoom(frame, was.frame) || sameSize(size, frame)) return frame
  const sides = known.get(keyOf(size))
  return sides ? { ...size, ...sides } : was.room
}

/** What follows once a new `size` or a new `frame` was told. */
export function nextRoom(
  was: Told,
  size: Size,
  frame: Room,
  known: KnownSides,
): Told {
  if (sameRoom(frame, was.frame) && sameSize(size, was.size)) return was
  const room = roomFor(was, size, frame, known)
  // The same numbers stay the same room, so nothing is drawn again when the safe area says them too.
  return { size, frame, room: sameRoom(room, was.room) ? was.room : room }
}
