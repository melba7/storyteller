// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

describe("how the transcript page is opened and closed", () => {
  const ROOT = resolve(__dirname, "../..")

  function sources(folder: string): string[] {
    const dir = join(ROOT, folder)
    if (!existsSync(dir)) return []
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) return sources(join(folder, name))
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
    })
  }

  function read(file: string) {
    return readFileSync(join(ROOT, file), "utf8")
  }

  it("the route's path is written once, in routes.ts, and only the gate pushes it", () => {
    const files = [
      ...sources("podcasts"),
      ...sources("modules/podcasts"),
      ...sources("app/(root)/podcasts"),
    ]
    const writers = files.filter((file) =>
      /\/podcasts\/transcript["'`]/.test(readFileSync(file, "utf8")),
    )
    expect(writers).toEqual([join(ROOT, "modules/podcasts/routes.ts")])
    const users = files.filter((file) =>
      readFileSync(file, "utf8").includes("TRANSCRIPT_HREF"),
    )
    expect(users).toEqual([
      join(ROOT, "modules/podcasts/routes.ts"),
      join(ROOT, "modules/podcasts/transcriptGate.ts"),
    ])
  })

  it("the layout makes the transcript one page that fades in over the player", () => {
    const layout = read("app/(root)/podcasts/_layout.tsx")
    expect(layout).toMatch(
      /<Stack\.Screen[^>]*name="transcript"[^>]*dangerouslySingular/s,
    )
    // As a "fullScreenModal" it takes the player away. iOS fades the one out while the other fades
    // in, and the page under the player shone through both.
    expect(layout).toMatch(/OVER_ALL = \{\s*presentation: "transparentModal"/)
    expect(layout).toMatch(
      /<Stack\.Screen[^>]*name="transcript"[^>]*\.\.\.OVER_ALL, animation: "fade"/s,
    )
  })

  it("the player stands out of sight under the page once that has faded in", () => {
    const layout = read("app/(root)/podcasts/_layout.tsx")
    expect(layout).toMatch(
      /transcriptListeners = \{\s*transitionEnd:.*?if \(!event\.data\.closing\) transcriptArrived\(\)/s,
    )
    expect(layout).toMatch(
      /<Stack\.Screen[^>]*name="transcript"[^>]*listeners=\{transcriptListeners\}/s,
    )
    const route = read("app/(root)/podcasts/player.tsx")
    expect(route).toContain(
      "useSyncExternalStore(watchTranscript, transcriptOver)",
    )
    // Out of the picture and not see-through: when the phone was opened meanwhile, the glass behind
    // Close and "…" did not come back.
    expect(route).toMatch(/AWAY = \{[^}]*transform: \[\{ translateY: \d{4,} \}/)
    expect(route).toMatch(
      /<SafeAreaProvider>\s*<View\s+style=\{under \? AWAY : HERE\}/,
    )
    expect(route).not.toContain("opacity")
    // Close on an open phone leaves both, and the player stays out of sight while it goes.
    expect(read("podcasts/TranscriptScreen.tsx")).toMatch(
      /closeTranscript\(router, both\)\s*if \(both\) closePlayer\(router\)/,
    )
  })

  it("the player's sheet does not take the page arriving for a swipe down", () => {
    const layout = read("app/(root)/podcasts/_layout.tsx")
    expect(layout).toMatch(
      /transitionStart:.*?closing\s*&&\s*!transcriptCovers\(\).*?playerLeaving\(\)/s,
    )
  })

  it("the page reports to the gate and closes through it", () => {
    const screen = read("podcasts/TranscriptScreen.tsx")
    expect(screen).toContain("transcriptShown()")
    expect(screen).toContain("transcriptGone()")
    expect(screen).toContain("closeTranscript(router)")
    expect(screen).not.toContain("router.back(")
    const page = read("podcasts/TranscriptPage.tsx")
    expect(page).toContain('testID="podcasts-transcript"')
    expect(page).toContain('testID="podcasts-transcript-close"')
  })

  it("beside the player it has the same names, and the lit button closes it", () => {
    expect(read("podcasts/Playing.tsx")).toContain('"podcasts-transcript"')
    expect(read("podcasts/PlayerToolbar.tsx")).toContain(
      '"podcasts-transcript-close"',
    )
  })

  it("the page has its own safe-area provider, so a turn or an unfold reaches it", () => {
    const route = read("app/(root)/podcasts/transcript.tsx")
    expect(route).toContain("<SafeAreaProvider>")
    expect(route).toContain("<TranscriptScreen />")
  })

  it("the page's Close button is drawn whether there is an episode or not", () => {
    // The page draws it over the words, and the route while nothing is loaded.
    for (const file of ["TranscriptPage", "TranscriptScreen"]) {
      expect(read(`podcasts/${file}.tsx`).match(/<CloseButton /g)?.length).toBe(
        1,
      )
    }
  })

  it("the search row's counter stays on one line and grows no more than 1.3 times", () => {
    const row = read("podcasts/TranscriptSearchRow.tsx")
    expect(row).toContain("numberOfLines={1}")
    expect(row).toContain("maxFontSizeMultiplier={1.3}")
  })

  it("a request for the transcript from the player runs once per mount", () => {
    const screen = read("podcasts/PlayerScreen.tsx")
    expect(screen).toContain("const transcriptAsked = useRef(false)")
    expect(screen).toContain("transcriptAsked.current = true")
  })
})
