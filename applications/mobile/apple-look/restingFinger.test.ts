// LOFI-FORK: a hand that rests on the glass holds no button back (apple-look/restingFinger.ts, see
// FORK.md). The fingers go through React Native's own code here, so an update that changes it shows.
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"

import { describe, expect, it } from "vitest"

import { letRest } from "./restingFinger"

const load = createRequire(import.meta.url)
const EVENTS = "react-native/src/private/renderer/events/ReactNativeResponder"

type Props = Record<string, (event: { nativeEvent: Told }) => unknown>
type Touch = { identifier: number }
type Told = { touches: Touch[]; changedTouches: Touch[] }

/** A view as the code of React Native sees it. */
class Element {
  constructor(
    readonly props: Props,
    readonly parent: Element | null = null,
  ) {}

  contains(other: Element): boolean {
    for (let at: Element | null = other; at; at = at.parent)
      if (at === this) return true
    return false
  }
}

/** React Native's own rule for who answers a touch, with its own surroundings left out. */
function reactNativesRule() {
  const babel = load("@babel/core") as typeof import("@babel/core")
  const root = path.dirname(load.resolve("react-native/package.json"))
  const file = path.join(root, "..", `${EVENTS}.js`)
  const made = babel.transformSync(readFileSync(file, "utf8"), {
    filename: file,
    babelrc: false,
    configFile: false,
    presets: [load.resolve("babel-preset-expo")],
    caller: { name: "metro", platform: "ios", bundler: "metro" } as never,
  })
  const parts: Record<string, unknown> = {
    FabricUIManager: { getFabricUIManager: () => null },
    EventInternals: { setCurrentTarget() {}, setTarget() {} },
    EventTargetInternals: { getEventTargetParent: (at: Element) => at.parent },
    NodeInternals: {
      getCurrentProps: (at: Element) => at.props,
      getNativeElementReference: () => null,
    },
    ReadOnlyElement: { __esModule: true, default: Element },
    ResponderEvent: {
      __esModule: true,
      default: class {
        constructor(
          readonly type: string,
          _: object,
          readonly nativeEvent: Told,
        ) {}
      },
    },
    ResponderTouchHistoryStore: {
      __esModule: true,
      default: { touchHistory: {}, recordTouchTrack() {} },
    },
  }
  const made_ = { exports: {} }
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- React Native's code, made above
  new Function("module", "exports", "require", "__DEV__", made?.code ?? "")(
    made_,
    made_.exports,
    (name: string) => parts[path.basename(name)] ?? load(name),
    false,
  )
  return made_.exports as {
    processResponderEvent: (type: string, view: Element, event: Told) => void
  }
}

/** A page with two buttons, and the fingers on it. */
function glass() {
  const { processResponderEvent } = reactNativesRule()
  const heard: string[] = []
  const page = new Element({})
  // As a Pressable answers: it takes a touch, and `onPress` comes when it is released.
  const button = (name: string) =>
    new Element(
      {
        onStartShouldSetResponder: () => true,
        onResponderTerminationRequest: () => true,
        onResponderMove: ({ nativeEvent }) =>
          heard.push(
            `${name} follows ${nativeEvent.touches.map((touch) => touch.identifier).join()}`,
          ),
        onResponderRelease: () => heard.push(`${name} pressed`),
        onResponderTerminate: () => heard.push(`${name} let go`),
      },
      page,
    )
  let timestamp = 0
  const tell = letRest((view, type, event) =>
    processResponderEvent(type, view as never, event as Told),
  )
  const down = new Map<number, Element>()
  const send = (type: string, finger: number, view: Element) => {
    // Each list has its own objects, as they come from iOS.
    const on = (which: (at: Element) => boolean) =>
      [...down.keys()]
        .filter((identifier) => which(down.get(identifier) ?? page))
        .map((identifier) => ({ identifier, timestamp }))
    tell(view as never, type, {
      identifier: finger,
      timestamp,
      touches: on(() => true),
      targetTouches: on((at) => at === view),
      changedTouches: [{ identifier: finger, timestamp }],
    })
  }
  return {
    heard,
    page,
    play: button("Play"),
    back: button("Back"),
    wait: (ms: number) => (timestamp += ms),
    down(finger: number, view: Element) {
      down.set(finger, view)
      send("topTouchStart", finger, view)
    },
    move: (finger: number) =>
      send("topTouchMove", finger, down.get(finger) ?? page),
    up(finger: number, type = "topTouchEnd") {
      const view = down.get(finger) ?? page
      down.delete(finger)
      send(type, finger, view)
    },
  }
}

const THUMB = 0
const FINGER = 1

describe("a button, while a hand holds the phone on the glass", () => {
  it("is pressed when its own finger lifts", () => {
    const { heard, page, play, down, up, wait } = glass()
    down(THUMB, page)
    wait(1000)
    down(FINGER, play)
    wait(80)
    up(FINGER)
    expect(heard).toEqual(["Play pressed"])
  })

  it("follows its own finger, and hears nothing of the thumb", () => {
    const { heard, page, play, down, move, up, wait } = glass()
    down(THUMB, page)
    wait(1000)
    down(FINGER, play)
    move(FINGER)
    move(THUMB)
    up(THUMB)
    expect(heard).toEqual(["Play follows 1"])
    up(FINGER)
    expect(heard).toEqual(["Play follows 1", "Play pressed"])
  })

  it("is not held back by another button, which the thumb rests on", () => {
    const { heard, play, back, down, up, wait } = glass()
    down(THUMB, back)
    wait(1000)
    down(FINGER, play)
    up(FINGER)
    up(THUMB)
    expect(heard).toEqual(["Back let go", "Play pressed"])
  })

  it("works again and again under the same thumb, and for the thumb itself afterwards", () => {
    const { heard, page, play, back, down, up, wait } = glass()
    down(THUMB, page)
    wait(1000)
    for (const press of [play, back]) {
      down(FINGER, press)
      up(FINGER)
      wait(1000)
    }
    up(THUMB)
    down(THUMB, play)
    up(THUMB)
    expect(heard).toEqual(["Play pressed", "Back pressed", "Play pressed"])
  })
})

describe("two fingers that come down together", () => {
  it("are left to React Native: the first button is pressed", () => {
    const { heard, play, back, down, up, wait } = glass()
    down(THUMB, back)
    wait(100)
    down(FINGER, play)
    up(FINGER)
    up(THUMB)
    expect(heard).toEqual(["Back pressed"])
  })
})

describe("one finger", () => {
  it("is passed on as it came", () => {
    const told: unknown[][] = []
    const tell = letRest((...all) => told.push(all))
    const view = new EventTarget()
    const events = ["topTouchStart", "topTouchMove", "topTouchEnd", "topScroll"]
    const sent = events.map((type) => {
      const touch = { identifier: 4, timestamp: 1 }
      const event = {
        ...touch,
        touches: type === "topTouchEnd" ? [] : [touch],
        targetTouches: [],
        changedTouches: [touch],
      }
      tell(view, type, event)
      return [view, type, event]
    })
    expect(told).toEqual(sent)
    told.forEach((all, at) => expect(all[2]).toBe(sent[at]?.[2]))
  })
})
