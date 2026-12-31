// LOFI-FORK: rules for the app's screens that only a picture or a finger found before (see
// FORK.md).
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS, filesWith, imported } from "./lookRules"

const ACCOUNT_PAGES = join("app", "(root)", "podcasts", "account")

describe("the app's screens", () => {
  it("draw every cover from a copy in its own size", () => {
    // expo-image by itself keeps the whole picture and scales it on the main thread, whenever a
    // cover is drawn or its place changes. With a few dozen covers an iPhone Duo stood still for
    // seconds each time it was opened, and iOS ended the app. `apple-look/SizedImage.tsx` asks
    // for the copy.
    const pictures = [...SCREENS].filter(([, code]) =>
      imported(code, "expo-image").includes("Image"),
    )
    expect(pictures.map(([path]) => path)).toEqual([
      join("apple-look", "SizedImage.tsx"),
    ])
    expect(
      filesWith(
        /\benforceEarlyResizing=\{/,
        // The copies stay in memory, which expo-image does not limit by itself.
        /\bconfigureCache\(\{ maxMemoryCost: /,
      ),
    ).toEqual([join("apple-look", "SizedImage.tsx")])
  })

  it("keep the place of what plays wherever a show can be followed", () => {
    // An episode of a show that is not followed has an id of its own, under which nothing is saved.
    // Once the show is followed only `adoptFollowedPreview` makes it the library's episode.
    const follow = [...SCREENS, ...HOOKS].filter(([, code]) =>
      imported(code, "@/modules/podcasts/dbFeeds").includes("subscribe"),
    )
    expect(follow.length).toBeGreaterThan(1)
    expect(
      follow
        .filter(([, code]) => !code.includes("await adoptFollowedPreview("))
        .map(([path]) => path),
    ).toEqual([])
  })

  it("lay out a page in one step when an iPhone Duo opens, and the one in front first", () => {
    // React Native has the window's new size up to half a second before what iOS keeps free at its
    // sides, so a page that reads both itself is laid out twice, the first time under the strip of
    // buttons. And iOS keeps every tab and every page under the top one: each of them was laid out
    // before iOS got the one in front. `apple-look/WindowFrame.tsx` tells both in one step, the
    // pages behind later. What is listed here stands in front of everything, or has next to
    // nothing to lay out.
    const reads =
      /(?<!useWhenSeen\()\b(?:useWindowDimensions|useSafeAreaInsets|useVerticalBarEdgeIOS)\(\)/
    expect(
      [...SCREENS, ...HOOKS]
        .filter(
          ([path, code]) =>
            path.startsWith("podcasts") &&
            (reads.test(code) ||
              /useWhenSeen\(use(?:WindowDimensions|SafeAreaInsets)\(\)\)/.test(
                code,
              )),
        )
        .map(([path]) => path),
    ).toEqual(
      ["SectionMenu.tsx", "SelectionBar.tsx"].map((name) =>
        join("podcasts", name),
      ),
    )
    expect(
      filesWith(
        /<WindowFrame>\s*<NativeTabs\b/,
        /<\/NativeTabs>\s*<\/WindowFrame>/,
      ),
    ).toEqual(filesWith(/<NativeTabs\b/))
  })

  it("lay out the bookcase in one step too", () => {
    const own =
      /\b(?:useWindowDimensions|useSafeAreaInsets|useVerticalBarEdgeIOS)\(/
    expect(
      filesWith(own).filter((path) =>
        /^apple-look\/(?:bookcase|books)\//.test(path),
      ),
    ).toEqual([])
  })

  it("take a touch for a tap only where the finger stayed", () => {
    // gesture-handler 3.3 knows no limit of its own: a finger that slid over a book opened it, and
    // one that pulled the player down from its seek bar jumped to another place first.
    const taps = [...SCREENS, ...HOOKS].flatMap(([path, code]) =>
      [...code.matchAll(/Gesture\.Tap\(\)[^]*?(?:\.onEnd|\.onStart)\(/g)].map(
        ([tap]) => ({ path, near: tap.includes(".maxDistance(") }),
      ),
    )
    expect(taps.length).toBeGreaterThan(2)
    expect(taps.filter(({ near }) => !near)).toEqual([])
  })

  it("ask for the text size alone where they need no more", () => {
    // `useWindowDimensions` has it too, but draws what asks anew for every new size of the window.
    // Rows, tiles, headings and bars asked so, and an iPhone Duo that was opened drew all four tabs
    // once for nothing before the page got its new room. The stack around the app is the original's.
    const askTheWindow =
      /\{ fontScale(?:: \w+)? \} = useWindowDimensions\(\)|useWindowDimensions\(\)\.fontScale/
    expect(
      [...SCREENS, ...HOOKS]
        .filter(([, code]) => askTheWindow.test(code))
        .map(([path]) => path),
    ).toEqual([join("app", "(root)", "_layout.tsx")])
  })

  it("never ask iOS where an iPhone Duo's strip is", () => {
    // The answer comes from the main thread, and while the phone is being opened iOS holds that for
    // half a second and more. JavaScript can stand still for as long at each change of the safe
    // area. `useVerticalBarEdgeIOS` hears of it instead.
    const asks = [...SCREENS, ...HOOKS].filter(([, code]) =>
      /\bgetVerticalBarEdgeIOS\(/.test(code),
    )
    expect(asks.map(([path]) => path)).toEqual([])
  })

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

  it("draw a swiped row's buttons only while it is pulled their way", () => {
    // Both sides' buttons lie under the row, the right ones on top. Two on each side are wider
    // than a phone's row, so a strip of "Download" stood over "Play Last". And one that grows
    // with the pull reached the other one past the middle of the row.
    const sides = [/renderLeftActions=/, /renderRightActions=/]
    const rows = filesWith(...sides)
    expect(rows.length).toBeGreaterThan(0)
    expect(filesWith(...sides, /= useSideLook\(/)).toEqual(rows)
  })

  it("keep a swipe back in its section, where Home is the last page", () => {
    // On the first page of a tab it went on to Books, whose home lies under Podcasts. And a file
    // that another app opened put a second Books home over the first one, to be swiped away too.
    const code = (...path: string[]) =>
      readFileSync(join(__dirname, "..", ...path), "utf8")
    expect(code("app", "(root)", "_layout.tsx")).toMatch(
      /name="podcasts" options=\{\{ gestureEnabled: false \}\}/,
    )
    expect(code("store", "listeners", "bookImportedListener.ts")).not.toContain(
      'router.replace("/")',
    )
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
      join("podcasts", "EpisodeMenu.tsx"),
      join("podcasts", "FollowLinkRow.tsx"),
      join("podcasts", "PlayerMenu.tsx"),
      join("podcasts", "PodcastsHome.tsx"),
    ])
    // It goes by the time between the two fingers too, which the buttons tell.
    expect(filesWith(/onPress[=:][{ ]timedPress\(/)).toEqual([
      join("apple-look", "GroupedList.tsx"),
      join("apple-look", "SectionHeader.tsx"),
      join("apple-look", "books", "BigCard.tsx"),
      join("apple-look", "books", "CarryOnButton.tsx"),
      join("apple-look", "books", "PageLinks.tsx"),
      join("apple-look", "settings", "PictureRow.tsx"),
      join("apple-look", "settings", "StatsRow.tsx"),
      join("podcasts", "BookmarkRow.tsx"),
      join("podcasts", "EpisodeBody.tsx"),
      join("podcasts", "EpisodeInformation.tsx"),
      join("podcasts", "EpisodeRow.tsx"),
      join("podcasts", "EpisodeSection.tsx"),
      join("podcasts", "PressableScale.tsx"),
      join("podcasts", "QueueRowSwipe.tsx"),
      join("podcasts", "SettingsGroup.tsx"),
      join("podcasts", "ShowSwitches.tsx"),
      join("podcasts", "ShowWords.tsx"),
    ])
  })

  it("keep Search in one row with the other tabs", () => {
    // iOS 27 gives a search tab a circle of its own when a tap on it also opens the keyboard.
    // Since iOS 27.2.1 such a circle can cover half the screen when an iPhone Duo is opened
    // (https://developer.apple.com/forums/thread/858766).
    const search = filesWith(/<NativeTabs\.Trigger\b[^>]*\brole="search"/)
    expect(search.length).toBeGreaterThan(0)
    expect(
      filesWith(
        /<NativeTabs\.Trigger\b[^>]*\brole="search"[^>]*\bdisableAutomaticSearchActivation\b/,
      ),
    ).toEqual(search)
    expect(filesWith(/<NativeTabs\.Trigger\b[^>]*\bprominent\b/)).toEqual([])
  })

  it("keep Save, Done and Cancel in reach on an iPhone Duo", () => {
    // It keeps a button with a word in the bar at the top, which goes away while a page is
    // scrolled down. `podcasts/useBarWord.ts` gives the button a symbol there.
    expect(
      filesWith(/>\s*(?:Save|Done|Cancel)\s*<\/Stack\.Toolbar\.Button>/),
    ).toEqual([])
  })

  it("offer Cancel in place of Back where something is saved", () => {
    const save = /barWord\("Save", "checkmark"\)/
    expect(filesWith(save)).toContain(join("podcasts", "PlaylistEditor.tsx"))
    expect(
      filesWith(
        save,
        /\bleft=\{\s*<Stack\.Toolbar\.Button\s+\{\.\.\.barWord\("Cancel", "xmark"\)\}/,
      ),
    ).toEqual(filesWith(save))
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

  it("keep a list's place when an iPhone Duo opens or a phone turns", () => {
    // LegendList forgets the height of every row when its columns change, and with it its place.
    // A list with another `key` is a new one: it starts at its top, and a field above it is new
    // too. `extraData` has the list draw its rows in their new width.
    const lists = filesWith(/\bnumColumns=/)
    expect(lists.length).toBeGreaterThan(0)
    expect(
      filesWith(/\bnumColumns=/, /\buseGridPlace\(/, /\bextraData=/),
    ).toEqual(lists)
    expect(filesWith(/\bkey=\{\s*(?:numColumns|columns|width)\b/)).toEqual([])
  })

  it("draw the first screen of a grid of covers, not ten rows of it", () => {
    // A FlatList draws ten rows before its first picture unless it is told otherwise, and a row of
    // a grid has two to four covers, each with a picture and a menu to hold. The Library tab made
    // twenty of them behind links that fill its first screen, and Shows up to forty before its
    // page slid in. iOS begins a slide only when all views of a page are made.
    const grids = filesWith(/<FlatList\b/, /<GridRow\b/)
    expect(grids.length).toBeGreaterThan(2)
    expect(
      filesWith(/<FlatList\b/, /<GridRow\b/, /\binitialNumToRender=\{/),
    ).toEqual(grids)
  })

  it("rest a sideways row on a whole card when an iPhone Duo opens or a phone turns", () => {
    // iOS keeps the points a row was moved by. The cards get another width, so these points end
    // in the middle of one. `useRestingCard` gives a row its steps and moves it.
    const rows = filesWith(/\{\.\.\.\w+\}[^]*\bsnapToAlignment="start"/)
    expect(rows.length).toBeGreaterThan(0)
    expect(filesWith(/\buseRestingCard</)).toEqual(rows)
    expect(filesWith(/\bsnapToInterval=/)).toEqual([])
  })

  it("stay below their bar when the keyboard goes away", () => {
    // React Native does not count the room that iOS keeps for a bar, so each of its scroll
    // commands at the top of a page puts the page under the title. Its own way to make room for
    // the keyboard sends one each time the keyboard comes or goes, and KeyboardAwareScrollView
    // sends one as the keyboard leaves, unless it is told these two things.
    const bar = /contentInsetAdjustmentBehavior=/
    const form = /<KeyboardAwareScrollView\b/
    expect(filesWith(bar, /\bautomaticallyAdjustKeyboardInsets\b/)).toEqual([])
    const forms = filesWith(bar, form)
    expect(forms.length).toBeGreaterThan(0)
    expect(
      filesWith(bar, form, /mode="layout"/, /\bdisableScrollOnKeyboardHide\b/),
    ).toEqual(forms)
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
    const settings = [...SCREENS.keys()].filter((path) =>
      path.startsWith(join("apple-look", "settings")),
    )
    expect(pages.length).toBeGreaterThan(0)
    expect(settings.length).toBeGreaterThan(20)
    for (const page of [...pages, ...settings])
      expect(SCREENS.get(page), page).not.toMatch(/\bp[xlr]-safe/)
  })

  it("keep the book's page when a sheet over it closes", () => {
    // Our own hook tells a moment later than the router. In between neither the page nor its sheet
    // seemed to be open, so the page was thrown away and loaded again. Now one look at the router's
    // stack answers both (apple-look/reader/pagesOver.test.ts).
    const reader = SCREENS.get(join("app", "(root)", "read", "[uuid].tsx"))!
    expect(imported(reader, "expo-router")).toContain("useRootNavigationState")
    expect(reader).toContain("readerBehind(")
    expect(reader).not.toContain("useIsFocused")
  })
})
