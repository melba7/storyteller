// LOFI-FORK: the touches of something on the bookcase (see docs/PLAN.md BS3, FORK.md).
import { type SharedValue } from "react-native-reanimated"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type Carry, dragGesture } from "./dragGesture"

type Answer = (event: object, success?: boolean) => void

/** A gesture that only keeps what it was told, for the test to play the finger with. */
class Told {
  answers: Record<string, Answer> = {}
  limits: Record<string, number> = {}
  onStart = (answer: Answer) => this.keep("start", answer)
  onUpdate = (answer: Answer) => this.keep("update", answer)
  onEnd = (answer: Answer) => this.keep("end", answer)
  onFinalize = (answer: Answer) => this.keep("finalize", answer)
  activateAfterLongPress = (ms: number) => this.limit("hold", ms)
  maxDuration = (ms: number) => this.limit("time", ms)
  maxDistance = (points: number) => this.limit("distance", points)
  private keep(name: string, answer: Answer) {
    this.answers[name] = answer
    return this
  }
  private limit(name: string, value: number) {
    this.limits[name] = value
    return this
  }
}

vi.mock("react-native-gesture-handler", () => ({
  Gesture: {
    Pan: () => new Told(),
    Tap: () => new Told(),
    Exclusive: (...all: Told[]) => all,
  },
}))
vi.mock("react-native-worklets", () => ({
  scheduleOnRN: (answer: (...args: unknown[]) => void, ...args: unknown[]) => {
    answer(...args)
  },
}))

function shared<T>(value: T) {
  let now = value
  return {
    get: () => now,
    set: (next: T) => {
      now = next
    },
  } as unknown as SharedValue<T>
}

const at = (absoluteX: number, absoluteY: number) => ({
  absoluteX,
  absoluteY,
  x: 5,
  y: 6,
})

let carry: Carry
let said: unknown[][]
const touches = (id: string) =>
  dragGesture(id, carry, true) as unknown as [Told, Told]

beforeEach(() => {
  said = []
  const says =
    (what: string) =>
    (...args: unknown[]) =>
      said.push([what, ...args])
  carry = {
    holds: shared<string | null>(null),
    x: shared(0),
    y: shared(0),
    offset: shared(30),
    onLift: says("lift"),
    onOver: says("over"),
    onPutDown: says("down"),
    onTap: says("tap"),
  }
})

describe("a book that is held", () => {
  it("comes up, follows the finger and is put down", () => {
    const [pan] = touches("salt")
    pan.answers["start"]?.(at(100, 200))
    expect(said).toEqual([
      ["lift", "salt", { x: 100, y: 200, inX: 5, inY: 6, offset: 30 }],
    ])
    pan.answers["update"]?.(at(120, 260))
    expect([carry.x.get(), carry.y.get()]).toEqual([120, 260])
    pan.answers["finalize"]?.(at(120, 260), true)
    expect(said.slice(1)).toEqual([
      ["over", 120, 260, 30],
      ["down", "salt", true],
    ])
    expect(carry.holds.get()).toBeNull()
  })

  it("is not dropped by a second finger, which lifts and opens nothing meanwhile", () => {
    const [first] = touches("salt")
    const [second, tap] = touches("lamp")
    first.answers["start"]?.(at(100, 200))
    said.length = 0
    // A thumb rests on another book, slides a little and goes again.
    second.answers["start"]?.(at(300, 500))
    second.answers["update"]?.(at(310, 510))
    second.answers["finalize"]?.(at(310, 510), true)
    tap.answers["end"]?.(at(300, 500), true)
    // Touched only for a moment: gesture-handler finishes every touch, also one that was no drag.
    second.answers["finalize"]?.(at(300, 500), false)
    expect(said).toEqual([])
    expect([carry.x.get(), carry.y.get()]).toEqual([100, 200])
    first.answers["finalize"]?.(at(100, 200), true)
    expect(said).toEqual([["down", "salt", true]])
  })

  it("goes back when iOS takes the touch away, for a call or a fold", () => {
    const [pan] = touches("salt")
    pan.answers["start"]?.(at(100, 200))
    pan.answers["finalize"]?.(at(100, 200), false)
    expect(said.at(-1)).toEqual(["down", "salt", false])
  })
})

describe("a tap", () => {
  it("opens the book, but not where the finger slid over it", () => {
    const [, tap] = touches("salt")
    // gesture-handler 3.3 has no limit of its own: every short touch was a tap, wherever it went.
    expect(tap.limits["distance"]).toBe(10)
    tap.answers["end"]?.(at(100, 200), true)
    expect(said).toEqual([["tap", "salt", expect.any(Number)]])
    tap.answers["end"]?.(at(100, 200), false)
    expect(said).toHaveLength(1)
  })

  it("does nothing on an ornament", () => {
    expect(dragGesture("plant", carry, false)).toBeInstanceOf(Told)
  })
})
