import { expect, it } from "vitest"

import { plainReason } from "./plainReason"

it("leaves out which native function failed", () => {
  expect(
    plainReason(
      "Failed to import book: Calling the 'openPublication' function has failed\n→ Caused by: Its files are missing.",
    ),
  ).toBe("Failed to import book: Its files are missing.")
})

it("leaves other failures as they are", () => {
  const failure = "Failed to download ebook: the server answered with error 404"
  expect(plainReason(failure)).toBe(failure)
})
