// LOFI-FORK: carrying a book or an ornament over the bookcase (see docs/PLAN.md BS3, FORK.md).
import * as Haptics from "expo-haptics"
import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react"
import { type HostInstance } from "react-native"
import {
  scrollTo,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { overBin } from "./binPlace"
import { type Aim, type AimShelf, aimAt, edgeSpeed } from "./carrying"
import { type Carry, type Grip } from "./dragGesture"
import { type BookcaseScroll } from "./useSeen"

/** The mini player lies over the page's end. */
const UNDER_BARS = 90

/** What is carried, how wide it is, and where it would go now. */
export interface Held {
  id: string
  width: number
  aim: Aim
}

/** What the hand knows beside that. */
interface Hand {
  id: string
  /** The bookcase's corner on the screen when the thing came up, and how far the page was then. */
  corner: { x: number; y: number }
  offset: number
  aim: Aim
  /**
   * The bin wakes only once the finger has been outside it, so a book that stands where the bin
   * comes up is not thrown away by lifting it and letting go.
   */
  armed: boolean
  inBin: boolean
}

/** The bookcase as it is drawn now. */
interface Around {
  root: RefObject<HostInstance | null>
  shelves: readonly AimShelf[]
  /** How high a row is, and what is free at the left of the planks. */
  row: number
  left: number
  room: { width: number; height: number }
  scroll: BookcaseScroll
  /** Where something stands and how wide it is, or nothing when it is not on the bookcase. */
  find: (id: string) => Omit<Held, "id"> | null
  /** What the finger holds, for the shelves to make room. */
  onHeld: (held: Held | null) => void
  onOverBin: (over: boolean) => void
  onTap: (id: string, at: number) => void
  onMove: (id: string, shelf: string, index: number) => void
  onThrowAway: (id: string) => void
}

const feel = (what: Promise<void>) => void what.catch(() => {})

/** `carrying` is whether something is held, and `inner` how wide the planks are. */
export function useCarry(carrying: boolean, inner: number, around: Around) {
  const { height } = around.room
  const { contentHeight, offset, ref, viewHeight } = around.scroll
  // What the answers below read: the finger moves on before React has drawn its last step.
  const now = useRef(around)
  useLayoutEffect(() => {
    now.current = around
  })
  const hand = useRef<Hand | null>(null)
  /** Lifted, and the bookcase's place is being asked: a finger let go by then lifts nothing. */
  const lifting = useRef<string | null>(null)

  const holds = useSharedValue<string | null>(null)
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  /** Where the finger would be if the thing lay in the bookcase's corner, and the page then. */
  const from = useSharedValue({ x: 0, y: 0, offset: 0 })
  const binHot = useSharedValue(false)

  const carry = useMemo((): Carry => {
    const lift = (id: string, grip: Grip, corner: Hand["corner"]) => {
      const found = now.current.find(id)
      if (!found) {
        // The library changed under the finger, and the book is gone.
        holds.set(null)
        return
      }
      hand.current = {
        id,
        corner,
        offset: grip.offset,
        aim: found.aim,
        armed: false,
        inBin: false,
      }
      binHot.set(false)
      from.set({
        x: corner.x + grip.inX,
        y: corner.y + grip.inY,
        offset: grip.offset,
      })
      now.current.onHeld({ id, ...found })
      feel(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium))
    }
    return {
      holds,
      x,
      y,
      offset,
      onTap: (id, at) => {
        if (!hand.current) now.current.onTap(id, at)
      },
      onLift: (id, grip) => {
        lifting.current = id
        now.current.root.current?.measureInWindow((cornerX, cornerY) => {
          if (lifting.current !== id) return
          lifting.current = null
          lift(id, grip, { x: cornerX, y: cornerY })
        })
      },
      onOver: (fingerX, fingerY, scrolled) => {
        const held = hand.current
        if (!held) return
        const { find, left, onHeld, onOverBin, room, row, shelves } =
          now.current
        const inBin = overBin(fingerX, fingerY, room.width, room.height)
        if (!inBin) held.armed = true
        if (held.armed && inBin !== held.inBin) {
          held.inBin = inBin
          binHot.set(inBin)
          onOverBin(inBin)
          if (inBin) feel(Haptics.selectionAsync())
        }
        if (held.inBin) return
        const aim = aimAt(
          shelves,
          fingerX - held.corner.x - left,
          fingerY - held.corner.y + scrolled - held.offset,
          row,
        )
        if (!aim) return
        if (aim.shelf === held.aim.shelf && aim.index === held.aim.index) return
        held.aim = aim
        const width = find(held.id)?.width
        if (width !== undefined) onHeld({ id: held.id, width, aim })
      },
      onPutDown: (id, dropped) => {
        if (lifting.current === id) lifting.current = null
        const held = hand.current
        if (held?.id !== id) return
        hand.current = null
        const { onHeld, onMove, onOverBin, onThrowAway } = now.current
        binHot.set(false)
        onOverBin(false)
        if (dropped && held.inBin) onThrowAway(id)
        else if (dropped) onMove(id, held.aim.shelf, held.aim.index)
        onHeld(null)
      },
    }
  }, [binHot, from, holds, offset, x, y])

  // Near the window's top or bottom the page scrolls under what is carried.
  const { onOver, onPutDown } = carry
  const edges = useFrameCallback(() => {
    if (holds.get() === null || binHot.get()) return
    const speed = edgeSpeed(y.get(), height)
    if (speed === 0) return
    // Never above where the page was when the book came up (or its top), nor past its end.
    const before = offset.get()
    const top = Math.min(0, from.get().offset)
    const bottom = Math.max(
      top,
      contentHeight.get() - viewHeight.get() + UNDER_BARS,
    )
    const next = Math.max(top, Math.min(bottom, before + speed))
    if (next === before) return
    scrollTo(ref, 0, next, false)
    scheduleOnRN(onOver, x.get(), y.get(), next)
  }, false)
  useEffect(() => {
    edges.setActive(carrying)
  }, [carrying, edges])

  // When the phone is opened or turned, or the page goes, what is carried goes back to its place.
  useEffect(
    () => () => {
      const id = hand.current?.id ?? lifting.current
      if (id == null) return
      holds.set(null)
      onPutDown(id, false)
    },
    [height, holds, inner, onPutDown],
  )

  /** What the finger holds, drawn in the bookcase's corner. */
  const lifted = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() - from.get().x },
      {
        translateY:
          y.get() - from.get().y + offset.get() - from.get().offset - 10,
      },
      { scale: binHot.get() ? 0.7 : 1.08 },
      { rotate: "-3deg" },
    ],
    opacity: binHot.get() ? 0.6 : 1,
  }))

  return { carry, lifted }
}
