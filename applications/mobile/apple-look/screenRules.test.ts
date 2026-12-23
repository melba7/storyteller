// LOFI-FORK: rules for the app's screens that only a picture or a finger found before (see
// FORK.md).
import { readFileSync, readdirSync } from "node:fs"
import { join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

const ROOT = resolve(__dirname, "..")
const FOLDERS = ["app", "apple-look", "components", "lofi", "podcasts"]
const ACCOUNT_PAGES = join("app", "(root)", "podcasts", "account")

/** The screens' code by its path in the app's folder. */
const SCREENS = new Map(
  FOLDERS.flatMap((folder) =>
    readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".tsx"))
      .map((name) => join(folder, name)),
  ).map((path) => [path, readFileSync(join(ROOT, path), "utf8")]),
)

/** The files whose code matches every one of `patterns`. */
function filesWith(...patterns: RegExp[]): string[] {
  return [...SCREENS]
    .filter(([, code]) => patterns.every((pattern) => pattern.test(code)))
    .map(([path]) => path)
}

/** What a file imports from `source` to use, without the types. */
function imported(code: string, source: string): string[] {
  return [...code.matchAll(/import (?!type )([^;]*?) from "([^"]+)"/g)]
    .filter(([, , from]) => from === source)
    .flatMap(([, names = ""]) => names.replace(/[{}]/g, "").split(","))
    .map((name) => name.trim())
    .filter((name) => name !== "" && !name.startsWith("type "))
}

describe("the app's screens", () => {
  it("open no menu of SwiftUI's", () => {
    // The tap that closes such a menu also lands on what is under the finger: in the reader it
    // hid the bars or turned the page. `apple-look/TapMenu.tsx` is the button to use.
    const menus = [...SCREENS].filter(
      ([, code]) =>
        imported(code, "@expo/ui/community/menu").length > 0 ||
        [
          ...imported(code, "@expo/ui"),
          ...imported(code, "@expo/ui/swift-ui"),
        ].some((name) => /^(?:Context)?Menu\b/.test(name)),
    )
    expect(menus.map(([path]) => path)).toEqual([])
  })

  it("have no safe-area class with a broken number", () => {
    // Uniwind drops such a class without a word: `px-safe-or-3.5` left the books at the edge.
    expect(filesWith(/-safe-(?:or|offset)-\d+\.\d/)).toEqual([])
  })

  it("speak for a tile that the router puts in a view of no size", () => {
    // iOS leaves what is in such a view out for VoiceOver, so SpokenTile stands around it.
    const links = filesWith(/<Link\.(?:AppleZoom|Menu|Preview)>/)
    expect(links.length).toBeGreaterThan(0)
    expect(links).toEqual(
      filesWith(/<Link\.(?:AppleZoom|Menu|Preview)>/, /<SpokenTile /),
    )
  })

  it("keep a row's swipe to the right from going back a page", () => {
    // Since iOS 26 such a swipe goes back from anywhere on a page, and it wins against a row that
    // React Native moves. `modules/podcasts/ownSwipeView.tsx` around the row makes it the row's.
    const rows = filesWith(/renderLeftActions=/)
    expect(rows.length).toBeGreaterThan(0)
    expect(filesWith(/renderLeftActions=/, /<OwnSwipeView/)).toEqual(rows)
  })

  it("put a swiped row's button away when another row opens or the list scrolls", () => {
    // As iOS's own lists do. `podcasts/useSwipeRow.ts` knows the row that is open.
    const rows = filesWith(/<Swipeable\b/, /@\/modules\/podcasts\//)
    expect(rows.length).toBeGreaterThan(0)
    expect(
      filesWith(/<Swipeable\b/, /@\/modules\/podcasts\//, /= useSwipeRow\(\)/),
    ).toEqual(rows)
    const row = /<(?:EpisodeRow|DragRow)\b/
    const list = /<(?:FlatList|ScrollView)\b/
    const lists = filesWith(row, list)
    expect(lists.length).toBeGreaterThan(0)
    expect(filesWith(row, list, /onScrollBeginDrag=\{closeOpenRow\}/)).toEqual(
      lists,
    )
  })

  it("open a page once, however fast a finger taps twice", () => {
    // `router.push` puts the same page on the stack twice, and since iOS 26 a page can be tapped
    // while it slides away. `pushOnce` (modules/podcasts/routes.ts) drops the second. Here it is
    // the action of a menu, which is gone after the first tap. Search opens the show of a link
    // it has followed, and its row waits meanwhile.
    expect(filesWith(/router\.push\(/)).toEqual([
      join("app", "(root)", "index.tsx"),
      join("components", "BookThumbnail.tsx"),
      join("podcasts", "EpisodeMenu.tsx"),
      join("podcasts", "EpisodePeek.tsx"),
      join("podcasts", "PlayerMenu.tsx"),
      join("podcasts", "PodcastsHome.tsx"),
      join("podcasts", "SearchShows.tsx"),
    ])
  })

  it("keep Save, Done and Cancel in reach on an iPhone Duo", () => {
    // It keeps a button with a word in the bar at the top, which goes away while a page is
    // scrolled down. `podcasts/useBarWord.ts` gives the button a symbol there.
    expect(
      filesWith(/>\s*(?:Save|Done|Cancel)\s*<\/Stack\.Toolbar\.Button>/),
    ).toEqual([])
  })

  it("keep typed text in the middle of its field", () => {
    // Tailwind's text sizes bring a line height of their own. iOS draws typed text at the bottom
    // of a line that is taller than the text, so such a field needs a `leading-` class as well.
    const fields = [...SCREENS].flatMap(([path, code]) =>
      [...code.matchAll(/<(?:Text)?Input\b([\s\S]*?)\/>/g)].map(
        ([, props = ""]) => ({
          path,
          typed: !props.includes("editable={false}"),
          names: /className="([^"]*)"/.exec(props)?.[1]?.split(" ") ?? [],
        }),
      ),
    )
    expect(fields.length).toBeGreaterThan(0)
    expect(
      fields.filter(
        ({ typed, names }) =>
          typed &&
          names.some((name) => /^text-(?:xs|sm|base|lg|\d?xl)$/.test(name)) &&
          !names.some((name) => name.startsWith("leading-")),
      ),
    ).toEqual([])
  })

  it("take a sheet's sides from the sheet, not from the window", () => {
    // Uniwind's safe-area classes always go by the window. On an open iPhone Duo the account
    // sheet stands clear of the window's strip of buttons, so they left room for it twice.
    const pages = [...SCREENS]
      .filter(([path]) => path.startsWith(ACCOUNT_PAGES))
      .flatMap(([, code]) =>
        [...code.matchAll(/from "@\/(podcasts\/\w+)"/g)].map(
          (found) => `${found[1]}.tsx`,
        ),
      )
    expect(pages.length).toBeGreaterThan(0)
    for (const page of pages)
      expect(SCREENS.get(page), page).not.toMatch(/\bp[xlr]-safe/)
  })
})
