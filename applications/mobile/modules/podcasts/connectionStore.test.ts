import { describe, expect, it, vi } from "vitest"

import {
  isOffline,
  reportConnection,
  subscribeConnection,
} from "./connectionStore"

describe("the connection store", () => {
  it("counts as connected until a refresh says otherwise", () => {
    expect(isOffline()).toBe(false)
  })

  it("follows what refreshes report and tells listeners only about changes", () => {
    const listener = vi.fn()
    const stop = subscribeConnection(listener)
    reportConnection(null)
    expect(listener).not.toHaveBeenCalled()
    reportConnection("offline")
    expect(isOffline()).toBe(true)
    reportConnection("offline")
    expect(listener).toHaveBeenCalledTimes(1)
    reportConnection("online")
    expect(isOffline()).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    reportConnection("offline")
    expect(listener).toHaveBeenCalledTimes(2)
    reportConnection("online")
  })
})
