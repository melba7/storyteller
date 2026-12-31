// LOFI-FORK: what a server says to "delete this book" (see docs/PLAN.md BS6).
import { describe, expect, it } from "vitest"

import { deletingProblem, mayBeGone } from "./serverDeletion"

describe("a book that a server did not delete", () => {
  it("is looked for again when it was gone already, or when no answer came", () => {
    expect(mayBeGone({ status: 404 })).toBe(true)
    expect(mayBeGone({ status: 502 })).toBe(true)
    expect(mayBeGone({ status: "TIMEOUT_ERROR" })).toBe(true)
    expect(mayBeGone({ status: "FETCH_ERROR" })).toBe(true)
    expect(mayBeGone({ status: 401 })).toBe(false)
    expect(mayBeGone({ status: 403 })).toBe(false)
  })

  it("is still there for a reason that is told", () => {
    expect(deletingProblem({ status: 401 })).toMatch(/Sign in/)
    expect(deletingProblem({ status: 403 })).toMatch(/not be allowed/)
    expect(deletingProblem({ status: 500 })).toMatch(/couldn’t delete/)
    expect(deletingProblem({ status: "FETCH_ERROR" })).toMatch(/didn’t answer/)
  })
})
