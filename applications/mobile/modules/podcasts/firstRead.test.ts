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

  it("lets the next use try again after a failed read, still not loaded", () => {
    const first = createFirstRead()
    first.begin()
    first.fail()
    expect(first.loaded()).toBe(false)
    expect(first.begin()).toBe(true)
    first.succeed()
    expect(first.loaded()).toBe(true)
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
