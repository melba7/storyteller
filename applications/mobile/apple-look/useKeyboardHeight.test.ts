// LOFI-FORK: tests for the room that the keyboard takes (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useKeyboardHeight } from "./useKeyboardHeight"

/** The library: what it says when a page asks, and who hears what iOS tells. */
const keyboard = vi.hoisted(() => ({
  shown: false,
  height: 0,
  ears: [] as { event: string; hear: (event: { height: number }) => void }[],
}))
/** The one page of these tests. */
const page = vi.hoisted(() => ({
  height: undefined as number | undefined,
  leave: undefined as (() => void) | undefined,
}))

vi.mock("react", () => ({
  useState: (first: () => number) => {
    page.height ??= first()
    return [page.height, (next: number) => (page.height = next)]
  },
  useEffect: (run: () => () => void) => {
    page.leave ??= run()
  },
}))
vi.mock("react-native-keyboard-controller", () => ({
  KeyboardController: {
    isVisible: () => keyboard.shown,
    state: () => ({ height: keyboard.height }),
  },
  KeyboardEvents: {
    addListener: (event: string, hear: () => void) => {
      const ear = { event, hear }
      keyboard.ears.push(ear)
      return {
        remove: () => keyboard.ears.splice(keyboard.ears.indexOf(ear), 1),
      }
    },
  },
}))

/** What iOS tells. The library itself holds the keyboard for shown until it is gone. */
function tell(event: string, height = 0) {
  if (event === "keyboardWillShow") Object.assign(keyboard, { shown: true })
  if (event === "keyboardDidHide") Object.assign(keyboard, { shown: false })
  if (event !== "keyboardWillHide") keyboard.height = height
  for (const ear of [...keyboard.ears])
    if (ear.event === event) ear.hear({ height })
}

beforeEach(() => {
  Object.assign(keyboard, { shown: false, height: 0, ears: [] })
  Object.assign(page, { height: undefined, leave: undefined })
})

describe("the room that the keyboard takes", () => {
  it("is taken as soon as the keyboard begins to come", () => {
    expect(useKeyboardHeight()).toBe(0)
    tell("keyboardWillShow", 304)
    expect(useKeyboardHeight()).toBe(304)
    // The phone was opened while one types: iOS tells the new height the same way.
    tell("keyboardWillShow", 264)
    expect(useKeyboardHeight()).toBe(264)
  })

  it("is given back as soon as the keyboard begins to go, not when it is gone", () => {
    useKeyboardHeight()
    tell("keyboardWillShow", 304)
    tell("keyboardWillHide")
    expect(useKeyboardHeight()).toBe(0)
  })

  it("is known to a page that comes while one types", () => {
    tell("keyboardWillShow", 304)
    expect(useKeyboardHeight()).toBe(304)
  })

  it("is given back by a page that came while the keyboard was already going", () => {
    tell("keyboardWillShow", 304)
    tell("keyboardWillHide")
    expect(useKeyboardHeight()).toBe(304)
    tell("keyboardDidHide")
    expect(useKeyboardHeight()).toBe(0)
  })

  it("does not matter any more to a page that is gone", () => {
    useKeyboardHeight()
    page.leave?.()
    expect(keyboard.ears).toEqual([])
  })
})
