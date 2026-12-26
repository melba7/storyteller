// LOFI-FORK: guards the pull that closes a player (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

type Touch = { absoluteY: number; translationY: number; velocityY: number }
type Heard = (event: Touch, success: boolean) => void

const heard = vi.hoisted(() => new Map<string, unknown>())

vi.mock("react-native-gesture-handler", () => {
  // Every part of a gesture's description gives the gesture back; the listeners are kept.
  const pan: object = new Proxy(
    {},
    {
      get: (_none, name: string) => (value: unknown) => {
        heard.set(name, value)
        return pan
      },
    },
  )
  return { Gesture: { Pan: () => pan } }
})
vi.mock("react-native-reanimated", () => ({
  withSpring: (goal: number) => goal,
  withTiming: (goal: number) => goal,
}))
vi.mock("react-native-worklets", () => ({
  scheduleOnRN: (run: () => void) => {
    run()
  },
}))

const { pullGesture } = await import("./pullGesture")

const GLASS = 678

function shared(value: number) {
  return {
    get: () => value,
    set: (next: number) => {
      value = next
    },
  }
}

/** A finger that comes down at the first place and is seen at the others. */
function pull(
  places: number[],
  { drag = places[1] ?? 0, speed = 0 }: { drag?: number; speed?: number } = {},
) {
  const pulled = shared(0)
  const onClose = vi.fn()
  pullGesture({
    pulled: pulled as never,
    from: shared(0) as never,
    height: GLASS,
    onClose,
  })
  const touch = (absoluteY: number) => ({
    absoluteY,
    // What iOS calls the way of a drag begins where it took the finger for one.
    translationY: absoluteY - drag,
    velocityY: speed,
  })
  const tell = (name: string, place: number) => {
    const listener = heard.get(name) as Heard | undefined
    listener?.(touch(place), true)
  }
  const [down = 0, ...rest] = places
  tell("onBegin", down)
  const seen = rest.map((place) => {
    tell("onUpdate", place)
    return pulled.get()
  })
  tell("onEnd", rest.at(-1) ?? down)
  tell("onFinalize", rest.at(-1) ?? down)
  return { seen, closes: onClose.mock.calls.length, at: pulled.get() }
}

describe("the pull that closes a player", () => {
  beforeEach(() => {
    heard.clear()
  })

  it("moves the page with the finger, from where the drag began", () => {
    expect(pull([118, 132, 182, 200]).seen).toEqual([0, 50, 68])
  })

  it("closes past the way that is far enough, and springs back before it", () => {
    expect(pull([118, 140, 283])).toMatchObject({ closes: 1, at: GLASS })
    expect(pull([118, 140, 281])).toMatchObject({ closes: 0, at: 0 })
  })

  it("closes with a short fling", () => {
    expect(pull([118, 140, 160], { speed: 901 }).closes).toBe(1)
    expect(pull([118, 140, 160], { speed: 900 }).closes).toBe(0)
    expect(pull([118, 134, 150], { speed: 2000 }).closes).toBe(0)
  })

  it("never lifts the page above its place", () => {
    expect(pull([300, 314, 250])).toMatchObject({ seen: [0, 0], closes: 0 })
  })

  it("counts the way a quick finger went before a busy app saw it move", () => {
    // Right after the player opened, a pull from 118 to 420 was seen first at 382.
    expect(pull([118, 382, 420])).toMatchObject({
      seen: [250, 288],
      closes: 1,
      at: GLASS,
    })
  })
})
