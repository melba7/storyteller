// LOFI-FORK: a touch whose view is gone (apple-look/lostTouch.ts, see FORK.md). The picture of the
// download button changed under a finger. The button stayed pressed, and the next tap, on the menu
// beside it, asked "Delete This Download?".
import { readFileSync } from "node:fs"
import path from "node:path"

import { beforeEach, describe, expect, it, vi } from "vitest"

import "./lostTouch"

type RawEvent = { eventName: string; nativeEvent: object }

const reactNative = vi.hoisted(() => {
  const listeners: Record<string, ((event: RawEvent) => void)[]> = {}
  /** What the buttons hear of. */
  const heard: { view: unknown; type: string; touch: object }[] = []
  return {
    listeners,
    heard,
    parts: {
      RawEventEmitter: {
        addListener(type: string, listener: (event: RawEvent) => void) {
          ;(listeners[type] ??= []).push(listener)
        },
      },
      get dispatchNativeEvent() {
        return (view: unknown, type: string, touch: object) => {
          heard.push({ view, type, touch })
        }
      },
    },
  }
})

vi.mock("react-native/react-private-interface", () => ({
  default: reactNative.parts,
}))

const button = new EventTarget()
const picture = new EventTarget()

/** What React Native 0.88.0 does with each event of iOS's. */
function send(type: string, view: EventTarget | null, nativeEvent = {}) {
  for (const listener of reactNative.listeners[type] ?? [])
    listener({ eventName: type, nativeEvent })
  if (view !== null)
    reactNative.parts.dispatchNativeEvent(view, type, nativeEvent)
  return nativeEvent
}

const heard = () => reactNative.heard.map(({ type }) => type)

beforeEach(() => {
  reactNative.heard.length = 0
})

describe("a touch", () => {
  it("reaches its button once when the view under the finger is still there", async () => {
    send("topTouchStart", picture)
    send("topTouchMove", picture)
    send("topTouchEnd", picture)
    await Promise.resolve()
    expect(heard()).toEqual(["topTouchStart", "topTouchMove", "topTouchEnd"])
  })

  it.each(["topTouchStart", "topTouchMove", "topTouchEnd", "topTouchCancel"])(
    "is not lost when that view is gone: %s",
    async (type) => {
      const touch = send(type, null)
      await Promise.resolve()
      expect(reactNative.heard).toEqual([
        { view: expect.any(EventTarget), type, touch },
      ])
    },
  )

  it("lets go of one button before the next is touched", async () => {
    send("topTouchEnd", null)
    // The same moment, as after a pause: another event, and the next tap.
    send("topLayout", button)
    send("topTouchStart", button)
    await Promise.resolve()
    expect(heard()).toEqual(["topLayout", "topTouchEnd", "topTouchStart"])
  })
})

describe("a hand that rests on the glass", () => {
  const finger = (identifier: number, timestamp: number) => ({
    identifier,
    timestamp,
  })
  /** One finger comes down or goes, while `rest` stay. */
  const about = (
    type: string,
    view: EventTarget | null,
    touch: ReturnType<typeof finger>,
    rest: ReturnType<typeof finger>[],
  ) => {
    const touches = type === "topTouchEnd" ? rest : [...rest, touch]
    const changedTouches = [touch]
    const targetTouches = touches.filter((other) => other === touch)
    send(type, view, { ...touch, touches, changedTouches, targetTouches })
  }

  it.each([
    ["is there", button],
    ["is gone", null],
  ])("is let go of before the next finger, whose view %s", async (_, view) => {
    const thumb = finger(1, 0)
    about("topTouchStart", picture, thumb, [])
    await Promise.resolve()
    about("topTouchStart", button, finger(2, 5000), [thumb])
    await Promise.resolve()
    about("topTouchEnd", view, finger(2, 5080), [thumb])
    await Promise.resolve()
    about("topTouchEnd", picture, finger(1, 9000), [])
    await Promise.resolve()
    expect(heard()).toEqual([
      "topTouchStart",
      "topTouchCancel",
      "topTouchStart",
      "topTouchEnd",
    ])
  })
})

describe("the installed React Native", () => {
  const read = (file: string) =>
    readFileSync(path.join(__dirname, "..", file), "utf8")

  it("still loses these touches", () => {
    // It does not from 0.88.2 on. Then lostTouch.ts needs only its `letRest`, and this test can go.
    for (const build of ["prod", "dev"])
      expect(
        read(
          `node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-${build}.js`,
        ),
      ).toMatch(
        /null != eventTarget &&\s+reactPrivateInterface\.dispatchNativeEvent\(/,
      )
  })

  it("is helped before the first page", () => {
    expect(read("components/StorytellerProvider.tsx")).toContain(
      'import "@/apple-look/lostTouch"',
    )
  })
})
