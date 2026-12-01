import { describe, expect, it } from "vitest"

import { createFirstRead } from "./firstRead"

describe("createFirstRead", () => {
  it("is not loaded until the first read is done", () => {
    const first = createFirstRead()
    expect(first.loaded()).toBe(false)
    expect(first.begin()).toBe(true)
    expect(first.loaded()).toBe(false)
    first.succeed()
    expect(first.loaded()).toBe(true)
  })

  it("starts the read once while it runs", () => {
    const first = createFirstRead()
    expect(first.begin()).toBe(true)
    expect(first.begin()).toBe(false)
    expect(first.begin()).toBe(false)
  })

  it("stops the wait after a failed read, and lets the next use try again", () => {
    const first = createFirstRead()
    first.begin()
    first.fail()
    // The screen leaves its blank wait and draws the store as it is.
    expect(first.loaded()).toBe(true)
    expect(first.begin()).toBe(true)
    // The second try does not blank the screen again.
    expect(first.loaded()).toBe(true)
    first.succeed()
    expect(first.loaded()).toBe(true)
    expect(first.begin()).toBe(false)
  })

  it("does not read again once loaded", () => {
    const first = createFirstRead()
    first.begin()
    first.succeed()
    expect(first.begin()).toBe(false)
  })

  it("stays loaded when a late read fails after the store was filled another way", () => {
    const first = createFirstRead()
    first.begin()
    first.succeed()
    first.fail()
    expect(first.loaded()).toBe(true)
    expect(first.begin()).toBe(false)
  })

  it("can be filled before any read begins", () => {
    const first = createFirstRead()
    first.succeed()
    expect(first.loaded()).toBe(true)
    expect(first.begin()).toBe(false)
  })
})
