// LOFI-FORK: the reader's bar as a slider through the chapter (see docs/POLISH-DESIGN.md, FORK.md).
import { useEffect, useState } from "react"
import { Gesture } from "react-native-gesture-handler"
import { useSharedValue } from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { pick } from "@/podcasts/haptics"

import { draggedTo } from "./placeDrag"

/** The page tells its new place a moment after the finger has left. So long the bar waits for it. */
const PAGE_ANSWERS_MS = 1200

/**
 * A sideways drag anywhere on the bar goes through the chapter: `at` is the place under the finger,
 * and the page turns there once, when it lifts. A tap stays a tap for what is under it.
 */
export function usePlaceDrag({
  now,
  stop,
  width,
  onPlace,
}: {
  now: number
  stop: number
  width: number
  onPlace?: ((place: number) => void) | undefined
}) {
  const [held, setHeld] = useState<{ at: number; down: boolean } | null>(null)
  const [known, setKnown] = useState(now)
  if (known !== now) {
    setKnown(now)
    if (held && !held.down) setHeld(null)
  }
  useEffect(() => {
    if (!held || held.down) return
    const timer = setTimeout(() => setHeld(null), PAGE_ANSWERS_MS)
    return () => clearTimeout(timer)
  }, [held])

  function move(from: number, moved: number) {
    setHeld({ at: draggedTo({ from, moved, width, stop }), down: true })
  }
  function land(from: number, moved: number) {
    const at = Math.round(draggedTo({ from, moved, width, stop }))
    setHeld({ at, down: false })
    pick()
    if (at !== Math.round(now)) onPlace?.(at)
  }
  function forget() {
    setHeld(null)
  }

  // Where the drag began: the place in the chapter, and how far the finger had gone by then.
  const start = useSharedValue({ from: 0, x: 0 })
  const gesture = Gesture.Pan()
    .enabled(!!onPlace && stop > 1)
    // Far enough that a finger which taps a button does not turn pages.
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onStart((event) => {
      "worklet"
      start.set({ from: now, x: event.translationX })
      scheduleOnRN(move, now, 0)
    })
    .onUpdate((event) => {
      "worklet"
      const { from, x } = start.get()
      scheduleOnRN(move, from, event.translationX - x)
    })
    .onEnd((event, success) => {
      "worklet"
      const { from, x } = start.get()
      if (success) scheduleOnRN(land, from, event.translationX - x)
      else scheduleOnRN(forget)
    })

  return { gesture, at: held?.at ?? now, down: held?.down ?? false }
}
