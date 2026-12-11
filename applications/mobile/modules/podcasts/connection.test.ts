import { describe, expect, it } from "vitest"

import { connectionAfterRefresh } from "./connection"

describe("connectionAfterRefresh", () => {
  it("is offline when the refresh gave up on a connection that carries no data", () => {
    expect(connectionAfterRefresh({ shows: 8, failed: 5, gaveUp: true })).toBe(
      "offline",
    )
  })

  it("is offline when every one of several shows failed", () => {
    expect(connectionAfterRefresh({ shows: 4, failed: 4, gaveUp: false })).toBe(
      "offline",
    )
  })

  it("is back when any show was read", () => {
    expect(connectionAfterRefresh({ shows: 4, failed: 3, gaveUp: false })).toBe(
      "online",
    )
    expect(connectionAfterRefresh({ shows: 4, failed: 0, gaveUp: false })).toBe(
      "online",
    )
  })

  it("knows nothing from a refresh of one or two shows that all failed", () => {
    expect(
      connectionAfterRefresh({ shows: 2, failed: 2, gaveUp: false }),
    ).toBeNull()
  })

  it("knows nothing when there were no shows to read", () => {
    expect(
      connectionAfterRefresh({ shows: 0, failed: 0, gaveUp: false }),
    ).toBeNull()
  })
})
