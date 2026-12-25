import { describe, expect, it } from "vitest"

import { listSource } from "./listSource"
import { episodeHref } from "./routes"

describe("the list an episode's page was opened from", () => {
  it.each(["latest", "up-next", "playlist:12", "show:https://a.example/feed"])(
    "is read from the address: %s",
    (value) => {
      expect(listSource(value)).toBe(value)
    },
  )

  it("is nothing when the address names none that we know", () => {
    expect(listSource(undefined)).toBeNull()
    expect(listSource("queue")).toBeNull()
    expect(listSource("show:")).toBeNull()
  })

  it("is in the link to the episode only when it is given", () => {
    expect(episodeHref(["(library)"], "7", "saved").params).toEqual({
      id: "7",
      from: "saved",
    })
    expect(episodeHref(["(library)"], "7").params).toEqual({ id: "7" })
  })
})
