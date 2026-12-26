// LOFI-FORK: the order of a list whose rows are dragged by their handle (see FORK.md).
import { useLayoutEffect, useRef, useState } from "react"
import {
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { MOVE } from "@/apple-look/look"
import {
  type DragStart,
  dropInto,
  moveShow,
  offsetsAt,
  placeAt,
  sameOrder,
} from "@/modules/podcasts/arrange"

/** The finger that holds a row. Another one that comes down meanwhile holds nothing. */
interface Hand {
  id: string
  turn: number
  /** What to add to the finger's place on the glass to have the row's offset. */
  grip: number
}

/** What a row needs to be dragged and to give way. All of it lives on the UI thread. */
export interface DragHold {
  hand: SharedValue<Hand | null>
  /**
   * Where each row's offset goes when no finger holds it. A row that was never moved has none,
   * which is 0.
   */
  goals: SharedValue<Record<string, number>>
  /** A finger came down on a row's handle. False while another one holds a row. */
  take: (id: string, offset: number, finger: number) => boolean
  /** The row under the finger has a new offset. */
  move: (offset: number) => void
  /** The finger is gone, or iOS took it away. */
  letGo: (offset: number) => void
}

interface Tree {
  /** The order in which the rows are drawn. */
  ids: string[]
  /** The caller's order that was looked at last. */
  seen: string[]
  /** Where the rows' offsets rest. Each row is drawn so much higher, so that they are not seen. */
  rests: Record<string, number>
}

/**
 * Drags the rows of a list without a new order in the tree while a finger is down: iOS ends the
 * touch of a view that is taken out, and a row that changes places jumps.
 *
 * Every row has an offset on the UI thread. The finger moves that of the row it holds, and those of
 * the rows that it passes go aside. When it lets go, React draws the new order, and in the same
 * step draws each moved row higher or lower by what its offset is going to be (`rests`). Both are
 * one picture, so it does not matter when it comes, and no offset has to go back to 0 at the right
 * moment: it stays, and the next drag begins from it.
 *
 * The caller's order is taken over whenever it is a new one, but not while a finger is down. Until
 * it has answered to `onChange`, the dropped order stays.
 */
export function useDragOrder({
  ids,
  heightOf,
  onChange,
  onDrop,
}: {
  ids: string[]
  heightOf: (id: string) => number
  onChange: (ids: string[]) => void
  onDrop: (() => void) | undefined
}) {
  const [tree, setTree] = useState<Tree>({ ids, seen: ids, rests: {} })
  const [held, setHeld] = useState(false)
  // The row that lies over the others: the held one, and until it is back among them.
  const [lifted, setLifted] = useState<string | null>(null)
  if (!held && !sameOrder(tree.seen, ids)) {
    setTree({ ids, seen: ids, rests: tree.rests })
  }

  // What a touch works on: the newest order, drawn or not yet.
  const now = useRef(tree)
  useLayoutEffect(() => {
    now.current = tree
  }, [tree])
  const caller = useRef({ ids, heightOf, onChange, onDrop })
  useLayoutEffect(() => {
    caller.current = { ids, heightOf, onChange, onDrop }
  })
  const begun = useRef<DragStart | null>(null)
  const landing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const hand = useSharedValue<Hand | null>(null)
  const turns = useSharedValue(0)
  const offset = useSharedValue(0)
  const start = useSharedValue<DragStart | null>(null)
  const goals = useSharedValue<Record<string, number>>({})

  // Made once: the gestures of the rows are not set up anew while one of them is under way.
  const [hold] = useState<DragHold>(() => {
    const begin = (id: string, turn: number) => {
      const { ids: order, rests } = now.current
      const from = order.indexOf(id)
      if (from < 0) return
      begun.current = {
        turn,
        from,
        ids: order,
        heights: order.map(caller.current.heightOf),
        rests: order.map((one) => rests[one] ?? 0),
      }
      start.set(begun.current)
      clearTimeout(landing.current)
      setHeld(true)
      setLifted(id)
    }

    const drop = (turn: number, at: number) => {
      const drag = begun.current
      if (drag?.turn !== turn) return
      begun.current = null
      const { ids: theirs, onChange: tell, onDrop: dropped } = caller.current
      // What the caller has now, when it has another order than the one that was dragged.
      const base = sameOrder(theirs, now.current.seen) ? drag.ids : theirs
      const to = placeAt(drag, at)
      const next =
        to === drag.from
          ? base
          : dropInto(
              base,
              moveShow(drag.ids, drag.from, to),
              drag.ids[drag.from] as string,
            )
      const rests = { ...now.current.rests, ...offsetsAt(drag, to) }
      // The rows are on their way there already, unless this thread was late.
      goals.set(rests)
      now.current = { ids: next, seen: theirs, rests }
      setTree(now.current)
      setHeld(false)
      landing.current = setTimeout(() => setLifted(null), MOVE.quick)
      if (sameOrder(next, base)) return
      tell(next)
      dropped?.()
    }

    return {
      hand,
      goals,
      take: (id, from, finger) => {
        "worklet"
        if (hand.get() !== null) return false
        const turn = turns.get() + 1
        turns.set(turn)
        offset.set(from)
        hand.set({ id, turn, grip: from - finger })
        scheduleOnRN(begin, id, turn)
        return true
      },
      move: (to) => {
        "worklet"
        offset.set(to)
      },
      letGo: (at) => {
        "worklet"
        const taken = hand.get()
        const drag = start.get()
        hand.set(null)
        if (taken === null) return
        if (drag?.turn === taken.turn) {
          goals.set({ ...goals.get(), ...offsetsAt(drag, placeAt(drag, at)) })
        }
        scheduleOnRN(drop, taken.turn, at)
      },
    }
  })

  // The rows that the held one passes give way, and come back when it does.
  useAnimatedReaction(
    () => {
      const drag = start.get()
      return drag !== null && drag.turn === hand.get()?.turn
        ? placeAt(drag, offset.get())
        : null
    },
    (place, before) => {
      const drag = start.get()
      if (drag === null || place === null || place === before) return
      goals.set({ ...goals.get(), ...offsetsAt(drag, place) })
    },
  )

  return { order: tree.ids, rests: tree.rests, held, lifted, hold }
}
