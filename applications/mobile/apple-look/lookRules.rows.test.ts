// LOFI-FORK: rules for the rows and menus that every list of episodes has (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "./lookRules"

const code = (name: string) => SCREENS.get(join("podcasts", `${name}.tsx`))!

describe("the rows of every list", () => {
  it("mount a swipe's buttons only when the row is pulled", () => {
    // Both sides' buttons are about 14 native views, on every row of a long list.
    const swipe = code("EpisodeRowSwipe")
    expect(swipe).toMatch(
      /onSwipeableOpenStartDrag=\{\(\) => setPulled\(true\)\}/,
    )
    expect(swipe).toMatch(
      /if \(!pulled\) return <View style=\{\{ width: SWIPE_BUTTON_WIDTH \}\} \/>/,
    )
  })

  it("do on a swipe, on holding and behind the dots what one menu says", () => {
    const row = code("EpisodeRow")
    expect(row.match(/useEpisodeMenu\(/g)).toHaveLength(1)
    expect(row).toMatch(/onAction=\{\(action\) => menu\.select\(action\.id\)\}/)
    expect(row).toMatch(/entries: layoutEntries\(menu\.layout\)/)
    expect(row).toMatch(/<EpisodeMenuButton menu=\{menu\}/)
    // Selecting several starts from the page's own menu.
    expect(row).not.toMatch(/selection\.(?:begin|start)/)
  })

  it("take their colours from what they stand on", () => {
    for (const name of ["EpisodeRow", "RowLook", "BookmarkRow", "PlayButton"]) {
      expect(code(name), name).toMatch(/= useTone\(\)/)
      expect(code(name), name).not.toMatch(/text-muted-foreground|text-primary/)
    }
  })
})
