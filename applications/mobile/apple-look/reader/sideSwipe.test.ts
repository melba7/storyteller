// LOFI-FORK: guards the swipe that turns a book's page from beside its words (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

type Heard = (event: { absoluteX: number; translationX: number }) => void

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
vi.mock("react-native-worklets", () => ({
  scheduleOnRN: (run: () => void) => {
    run()
  },
}))

const { sideSwipe } = await import("./sideSwipe")

/** Where a finger comes down, where iOS takes it for a drag, and where it is lifted. */
function swipe(down: number, drag: number, up: number) {
  let kept = 0
  const from = { get: () => kept, set: (next: number) => (kept = next) }
  const turns: string[] = []
  sideSwipe({
    from: from as never,
    onBack: () => turns.push("back"),
    onNext: () => turns.push("next"),
  })
  const tell = (name: string, absoluteX: number) =>
    (heard.get(name) as Heard | undefined)?.({
      absoluteX,
      translationX: name === "onBegin" ? 0 : absoluteX - drag,
    })
  tell("onBegin", down)
  tell("onEnd", up)
  return turns
}

describe("a swipe that begins beside a book's words", () => {
  beforeEach(() => {
    heard.clear()
  })

  it("turns on to the left and back to the right", () => {
    expect(swipe(440, 428, 300)).toEqual(["next"])
    expect(swipe(20, 32, 160)).toEqual(["back"])
  })

  it("does not turn back when a busy phone sees a quick one only at its end", () => {
    expect(swipe(440, 300, 300)).toEqual(["next"])
    expect(swipe(20, 160, 160)).toEqual(["back"])
  })
})
