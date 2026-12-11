import { describe, expect, it, vi } from "vitest"

const storage = vi.hoisted(() => {
  let answer: (saved: string | null) => void = () => {}
  return {
    getItem: vi.fn(
      () =>
        new Promise<string | null>((resolve) => {
          answer = resolve
        }),
    ),
    setItem: vi.fn(() => Promise.resolve()),
    answer: (saved: string | null) => answer(saved),
  }
})

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: storage,
}))

const { changeRideMinutes, getRideMinutes } = await import("./rideSettings")

describe("the ride length setting", () => {
  it("keeps a length chosen before the saved one was read", async () => {
    expect(getRideMinutes()).toBe(60)
    await changeRideMinutes(90)
    storage.answer("30")
    await Promise.resolve()
    await Promise.resolve()
    expect(getRideMinutes()).toBe(90)
    expect(storage.setItem).toHaveBeenCalledWith("podcasts.rideMinutes", "90")
  })
})
