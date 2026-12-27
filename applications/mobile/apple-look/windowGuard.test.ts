// LOFI-FORK: the app fills an iPhone Duo that is opened while a page slides (WindowGuard.swift, see
// FORK.md). The fault is iOS's own, and only pages that cover the whole display have it, so the guard
// is to be looked at again when those pages come another way.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const read = (...parts: string[]) =>
  readFileSync(path.join(__dirname, "..", ...parts), "utf8")

const guard = read("modules/podcasts/ios/WindowGuard.swift")

describe("the app on a phone that is opened while a page slides", () => {
  it("still needs the guard: the players and the transcript cover the whole display", () => {
    const books = read("app/(root)/_layout.tsx")
    const podcasts = read("app/(root)/podcasts/_layout.tsx")
    expect(books).toContain('presentation: "transparentModal"')
    expect(podcasts).toContain('presentation: "transparentModal"')
    expect(podcasts).toContain('presentation: "fullScreenModal"')
    // While one of these comes or leaves, iOS keeps the window on the side it has.
    const styles = read("node_modules/react-native-screens/ios/RNSScreen.mm")
    expect(styles).toContain("= UIModalPresentationOverFullScreen;")
    expect(styles).toContain("= UIModalPresentationFullScreen;")
  })

  it("leaves a window alone that came along by itself", () => {
    const asked = guard.indexOf("isLeftBehind(window) else { return }")
    const letGo = guard.indexOf("window.windowScene = nil")
    expect(asked).toBeGreaterThan(0)
    expect(letGo).toBeGreaterThan(asked)
    // It is never left without its scene.
    expect(guard.indexOf("window.windowScene = scene")).toBeGreaterThan(letGo)
  })

  it("does not hide the window: shown again it had its new size, but still lay turned", () => {
    expect(guard).not.toContain("isHidden = true")
  })

  it("looks again a little later: a slide that just ends tells nobody any more", () => {
    const changed = guard.slice(
      guard.indexOf("func changed("),
      guard.indexOf("func lookAfterSlide("),
    )
    expect(changed).toContain("lookAfterSlide(window)")
    const pauses = /for pause in \[([^\]]+)\]/.exec(changed)?.[1]?.split(", ")
    expect(pauses?.length).toBeGreaterThan(1)
    // The window comes along in the same moment as the phone, so the first look finds it in place.
    expect(Number(pauses?.[0])).toBeGreaterThanOrEqual(0.2)
    expect(changed).toContain("windowLevel == .normal { bringRound(window) }")
  })

  it("never holds the phone in a position", () => {
    expect(guard).not.toMatch(
      /requestGeometryUpdate|OrientationLocked|supportedInterfaceOrientations/,
    )
  })

  it("is guarded from the app's start", () => {
    expect(read("modules/podcasts/ios/PodcastsAppDelegate.swift")).toContain(
      "WindowGuard.install()",
    )
  })
})
