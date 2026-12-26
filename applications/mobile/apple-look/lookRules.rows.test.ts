// LOFI-FORK: rules for the rows and menus that every list of episodes has (see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS } from "./lookRules"

const code = (name: string) => SCREENS.get(join("podcasts", `${name}.tsx`))!
const dragOrder = HOOKS.get(join("podcasts", "useDragOrder.ts"))!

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

  it("close another row that is open, also when a long swipe does its action at once", () => {
    expect(code("EpisodeRowSwipe")).toMatch(
      /onSwipeableWillOpen=\{\(\) => \{[^}]*?opened\(\)\s*if \(full\.current !== null\) act\(full\.current\)\s*\}\}/,
    )
  })

  it("offer Undo however an episode leaves Up Next, also for VoiceOver", () => {
    expect(code("EpisodeMenu")).toMatch(
      /function takeOutOfUpNext\([\s\S]*?undo: removeQueued\(id\)/,
    )
    for (const name of ["UpNext", "PlayerQueue"]) {
      expect(code(name), name).toContain(
        'if (name === "remove") takeOutOfUpNext(id)',
      )
    }
  })

  it("do on a swipe, on holding and behind the dots what one menu says", () => {
    const row = code("EpisodeRow")
    expect(row.match(/useEpisodeMenu\(/g)).toHaveLength(1)
    expect(row).toMatch(/onAction=\{\(action\) => menu\.select\(action\.id\)\}/)
    expect(row).toMatch(/entries: layoutEntries\(menu\.layout\)/)
    expect(row).toMatch(/<EpisodeEnd\b[^>]*\bmenu=\{menu\}/)
    expect(code("EpisodeButtons")).toMatch(/<EpisodeMenuButton menu=\{menu\}/)
    // Selecting several starts from the page's own menu.
    expect(row).not.toMatch(/selection\.(?:begin|start)/)
  })

  it("show a download in one place, before the dots, on rows and on cards", () => {
    const end = code("EpisodeButtons")
    expect(end.match(/<DownloadButton episode=\{episode\} \/>/g)).toHaveLength(
      1,
    )
    expect(end.indexOf("<DownloadButton")).toBeLessThan(
      end.indexOf("<EpisodeMenuButton"),
    )
    for (const name of ["EpisodeRow", "EpisodeCard", "ContinueShelf"]) {
      expect(code(name), name).toMatch(
        /<EpisodeEnd\s+episode=\{episode\}\s+menu=\{menu\}/,
      )
      // Not before the date as well.
      expect(code(name), name).not.toMatch(/arrow\.down|<DownloadButton/)
    }
  })

  it("say of a bookmark first where it is, then its title, then what was said there", () => {
    const row = code("BookmarkRow")
    expect(
      [...row.matchAll(/<Text\s+variant="(\w+)"/g)].map(([, style]) => style),
    ).toEqual(["date", "queueTitle", "second"])
    expect(
      row.indexOf("formatTime(bookmark.positionSeconds), context"),
    ).toBeLessThan(row.indexOf("{bookmarkHeadline(bookmark)}"))
  })

  it("have one small sign before the date and leave out the page's own", () => {
    const look = code("RowLook")
    const sign = look.slice(look.indexOf("export function DateSign"))
    expect(sign.slice(0, sign.indexOf("\n}\n")).match(/<SFIcon/g)).toHaveLength(
      1,
    )
    expect(code("EpisodeRow")).toMatch(
      /rowSign\(\{ played, saved, video \}, own\)/,
    )
    expect(code("EpisodeListScreen")).toMatch(/own=\{own\}/)
  })

  it("draw a download's four signs in one size, so nothing moves from one to the next", () => {
    const signs = code("DownloadSign")
    expect(signs).toMatch(
      /const size = inLine \? DOWNLOAD\.inLine : DOWNLOAD\.size/,
    )
    expect(signs.match(/\bsize=\{[^}]*\}/g)).toEqual([
      "size={size}",
      "size={size}",
    ])
    expect(signs).toMatch(/width: size, height: size/)
    for (const name of [
      "arrow.down.circle",
      "exclamationmark.circle",
      "arrow.down.circle.fill",
    ]) {
      expect(signs, name).toContain(`"${name}"`)
    }
  })

  it("say in an order at the end of the grey line what is on the phone", () => {
    const look = code("RowLook")
    const order = look.slice(look.indexOf("export function OrderRowLook"))
    // One small sign right after the words, so that the title runs on to the grip or the dots.
    expect(order).toMatch(/\{text\}\s*<\/Text>\s*\{sign\}\s*<\/View>/)
    expect(order).toMatch(/numberOfLines=\{orderTitleLines\(fontScale\)\}/)
    expect(code("QueueRow")).toMatch(
      /<DownloadSign info=\{download\}[^>]* inLine \/>/,
    )
  })

  it("keep the small cover at the left for the lists that one orders by hand", () => {
    // A list to choose from has the big row, Downloaded too: its grey line ends with the size.
    expect(code("EpisodeRow")).not.toMatch(/OrderRowLook/)
    const list = code("Downloads")
    expect(list).toMatch(/<EpisodeRow\b[^>]*\bline=\{line\}/)
    expect(list).toMatch(/<RowsSkeleton place="padded" episodes \/>/)
    // What is there needs no sign on a page of what is there.
    expect(code("EpisodeRow")).toMatch(/onPhone=\{from === "downloads"\}/)
  })

  it("follow their words in height, in a list to drag too", () => {
    const row = code("DragRow")
    expect(row).toMatch(/\{ minHeight: least,/)
    expect(row).toMatch(/onLayout=\{\(event\) => onHeight\(/)
    // The rows give way by the heights that were drawn, not by the least one.
    expect(code("DragList")).toMatch(
      /heightOf: \(id\) => heights\.current\.get\(id\) \?\? rowHeight/,
    )
    expect(dragOrder).toMatch(
      /heights: order\.map\(caller\.current\.heightOf\)/,
    )
    // A view of a set height, or one whose height is that of what stands around it, would cut them.
    for (const name of [
      "DragList",
      "DragRow",
      "QueueRowSwipe",
      "ChosenGround",
    ]) {
      expect(code(name), name).not.toMatch(/\bh-full\b|\bheight: rowHeight/)
    }
    for (const name of ["SpokenResults", "Downloads"]) {
      expect(code(name), name).not.toMatch(/height: orderRowHeight/)
    }
  })

  it("keep their order in the tree while a finger drags one of them", () => {
    // iOS ends the touch of a view that is taken out and put in elsewhere.
    expect(dragOrder).toMatch(
      /if \(!held && !sameOrder\(tree\.seen, ids\)\) \{/,
    )
    expect(dragOrder.match(/\bsetTree\(/g)).toHaveLength(2)
    expect(code("DragList")).toMatch(/\{order\.map\(\(id, index\) => \(/)
  })

  it("stand still while one is dragged, in a list that iOS still takes for one that scrolls", () => {
    // Without `scrollEnabled` iOS gives the bar's room back, and the page jumps up by it.
    const list = code("DragList")
    expect(list).toMatch(/pointerEvents=\{held \? "none" : "auto"\}/)
    expect(list).not.toMatch(/scrollEnabled=/)
  })

  it("leave a finger on the sign of an episode on the phone to the row or the card", () => {
    const button = code("DownloadButton")
    expect(button).toMatch(/place === "sign"/)
    expect(button).toMatch(/pointerEvents="none"/)
    // A long pill beside it takes room from its square, never from the dots or the pill.
    expect(button).toMatch(/flexShrink: 1,\s*minWidth: DOWNLOAD\.size/)
    expect(code("EpisodeButtons")).toMatch(/className="-my-2 ml-auto shrink /)
    // The card's press lies under these buttons.
    expect(code("EpisodeButtons")).toMatch(/pointerEvents="box-none"/)
  })

  it("show in the same place what is on the phone while several are picked", () => {
    // The buttons go then, and "Download" is one of the things to do with the picked ones.
    const row = code("EpisodeRow")
    expect(row).toMatch(
      /picking \? \(\s*download \? \(\s*<View\b[^>]*marginRight: BUTTON\.touch - END_OUT[^>]*>\s*<DownloadSign info=\{download\} \/>/,
    )
  })

  it("take their colours from what they stand on", () => {
    for (const name of ["EpisodeRow", "RowLook", "BookmarkRow", "PlayButton"]) {
      expect(code(name), name).toMatch(/= useTone\(\)/)
      expect(code(name), name).not.toMatch(/text-muted-foreground|text-primary/)
    }
  })
})
