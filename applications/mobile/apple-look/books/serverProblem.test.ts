// LOFI-FORK: what a pull says that did not reach the server (see FORK.md).
import { describe, expect, it } from "vitest"

import { serverProblem } from "./serverProblem"

const LINE = "Couldn't reach your server. Check your connection."

describe("serverProblem", () => {
  it("says nothing while every server answers", () => {
    expect(serverProblem([])).toBeNull()
    expect(serverProblem([undefined, undefined])).toBeNull()
  })

  it("speaks when one of them gives no answer, or fails itself", () => {
    expect(serverProblem([undefined, { status: "FETCH_ERROR" }])).toBe(LINE)
    expect(serverProblem([{ status: "TIMEOUT_ERROR" }])).toBe(LINE)
    expect(serverProblem([{ status: 502 }])).toBe(LINE)
    // What was thrown on the way has no number.
    expect(serverProblem([{}])).toBe(LINE)
  })

  it("leaves a login that is no longer taken to its own card", () => {
    expect(serverProblem([{ status: 401 }])).toBeNull()
  })
})
