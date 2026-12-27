// LOFI-FORK: what has a held menu opens its page after a slow tap too (SlowTapGuard.swift and
// HoldMenu.swift, see FORK.md). The guard reaches into expo-router's link, so a newer one has to be
// looked at again.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const read = (...parts: string[]) =>
  readFileSync(path.join(__dirname, "..", ...parts), "utf8")

const guard = read("modules/podcasts/ios/SlowTapGuard.swift")
const link = read(
  "node_modules/expo-router/ios/LinkPreview/LinkPreviewNativeView.swift",
)

/** The body of a method of the link's view, by the last name in its parentheses. */
const method = (name: string) =>
  new RegExp(`${name} [^{]*\\{([^}]*)`).exec(link)?.[1] ?? ""

describe("a slow tap on a cover with a menu", () => {
  it("is still taken away by the link itself, which the guard is for", () => {
    expect(method("configurationForMenuAtLocation")).toContain(
      "cancelReactNativeTouches()",
    )
  })

  it("meets the link's view and method where the guard looks for them", () => {
    expect(link).toContain("class NativeLinkPreviewView:")
    expect(guard).toContain('"ExpoRouter.NativeLinkPreviewView"')
    expect(guard).toContain("configurationForMenuAtLocation:)")
  })

  it("is taken from the first touches above the link, which is the stand-in", () => {
    const taken = link.slice(link.indexOf("func cancelReactNativeTouches()"))
    expect(taken).toContain('NSClassFromString("RCTSurfaceTouchHandler")')
    expect(taken).toContain("var view: UIView? = self")
    expect(taken).toContain("gestureRecognizers?.first(")
    expect(guard).toContain('NSClassFromString("RCTSurfaceTouchHandler")')
    expect(guard).toContain("view.addGestureRecognizer(standIn)")
  })

  it("is guarded from the app's start", () => {
    expect(read("modules/podcasts/ios/PodcastsAppDelegate.swift")).toContain(
      "SlowTapGuard.install()",
    )
  })
})

describe("a slow tap on a row or a tile with the app's own held menu", () => {
  const hold = read("modules/podcasts/ios/HoldMenu.swift")
  const ready = hold.slice(
    hold.indexOf("configurationForMenuAtLocation"),
    hold.indexOf("highlightPreviewForItemWithIdentifier"),
  )

  it("is a tap until iOS has decided on the menu", () => {
    const asked = ready.indexOf("SlowTapGuard.decision(on: interaction)")
    const waits = ready.indexOf("PageSwipeGuard.endPress(with: decides)")
    const atOnce = ready.indexOf("PageSwipeGuard.endPress(under: view)")
    expect(asked).toBeGreaterThan(0)
    expect(waits).toBeGreaterThan(asked)
    // Only where iOS has no such gesture the press ends as soon as iOS gets ready.
    expect(ready.slice(waits, atOnce)).toContain("} else {")
  })
})
