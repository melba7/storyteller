import { afterEach, describe, expect, it, vi } from "vitest"

import {
  type ConnectionSource,
  isOffline,
  resetConnectionForTest,
  startConnection,
  subscribeConnection,
} from "./connectionStore"

function source(initial: boolean | Promise<boolean>) {
  let listener: ((event: { connected: boolean }) => void) | null = null
  const remove = vi.fn()
  const native: ConnectionSource = {
    hasConnection: () => Promise.resolve(initial),
    addListener: (_name, next) => {
      listener = next
      return { remove }
    },
  }
  return {
    native,
    send: (connected: boolean) => listener?.({ connected }),
  }
}

afterEach(resetConnectionForTest)

describe("the connection store", () => {
  it("counts as connected with no native module or before it answers", () => {
    startConnection(null)
    expect(isOffline()).toBe(false)
  })

  it("takes the first answer from the native function", async () => {
    const { native } = source(false)
    const listener = vi.fn()
    subscribeConnection(listener)
    startConnection(native)
    await vi.waitFor(() => expect(isOffline()).toBe(true))
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("follows the event and tells listeners only about changes", async () => {
    const { native, send } = source(true)
    const listener = vi.fn()
    const stop = subscribeConnection(listener)
    startConnection(native)
    await Promise.resolve()
    send(true)
    expect(listener).not.toHaveBeenCalled()
    send(false)
    expect(isOffline()).toBe(true)
    send(false)
    send(true)
    expect(isOffline()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    send(false)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it("keeps an event that arrives before the first answer", async () => {
    let answer: (connected: boolean) => void = () => {}
    const late = new Promise<boolean>((resolve) => {
      answer = resolve
    })
    const { native, send } = source(late)
    startConnection(native)
    send(false)
    answer(true)
    await late
    await Promise.resolve()
    expect(isOffline()).toBe(true)
  })

  it("starts only once", () => {
    const first = source(true)
    const addListener = vi.spyOn(first.native, "addListener")
    startConnection(first.native)
    startConnection(first.native)
    expect(addListener).toHaveBeenCalledTimes(1)
  })

  it("stays connected when the native function fails", async () => {
    const native: ConnectionSource = {
      hasConnection: () => Promise.reject(new Error("no")),
      addListener: () => ({ remove: () => {} }),
    }
    startConnection(native)
    await Promise.resolve()
    expect(isOffline()).toBe(false)
  })
})
