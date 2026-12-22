// LOFI-FORK: tests for reading a book's description (see FORK.md).
import { describe, expect, it } from "vitest"

import { type DescriptionBlock, descriptionBlocks } from "./descriptionBlocks"

/** The blocks as short text: `*bold*`, `_italic_`, `[link](address)` and a list row's mark. */
function shown(html: string) {
  return descriptionBlocks(html).map(({ mark, runs }: DescriptionBlock) => {
    const text = runs
      .map((run) => {
        let words = run.text
        if (run.italic) words = `_${words}_`
        if (run.bold) words = `*${words}*`
        return run.link ? `[${words}](${run.link})` : words
      })
      .join("")
    return mark ? `${mark} ${text}` : text
  })
}

describe("descriptionBlocks", () => {
  it("makes a block of each paragraph and keeps slanted and bold words", () => {
    expect(
      shown(
        "<p>The harbour freezes in <i>Gull Point</i>.</p>\n<p>Ada has <b>kept</b> the light.</p>",
      ),
    ).toEqual([
      "The harbour freezes in _Gull Point_.",
      "Ada has *kept* the light.",
    ])
  })

  it("makes no empty blocks of the boxes a library program puts around them", () => {
    expect(
      shown(
        '<div>\n<div><p class="description">One.</p>\n\n<p> </p><p>Two.</p></div>\n</div>',
      ),
    ).toEqual(["One.", "Two."])
  })

  it("starts a line at a break, and a block at two", () => {
    expect(shown("One<br>two<br/>\nthree")).toEqual(["One\ntwo\nthree"])
    expect(shown("One.<br><br />Two.<br><br><br>Three.")).toEqual([
      "One.",
      "Two.",
      "Three.",
    ])
  })

  it("draws lists with their marks", () => {
    expect(
      shown(
        "<p>With:</p><ul><li>Oil</li><li><p>Wicks</p></li></ul><ol><li>First<li>Second</ol><p>End.</p>",
      ),
    ).toEqual(["With:", "• Oil", "• Wicks", "1. First", "2. Second", "End."])
  })

  it("draws a heading bold", () => {
    expect(shown("<h2>About the <em>book</em></h2>It is long.")).toEqual([
      "*About the **_book_*",
      "It is long.",
    ])
  })

  it("reads the signs that are written as names or numbers", () => {
    expect(
      shown(
        "Tom&nbsp;&amp;&nbsp;Jerry&#8217;s caf&eacute; &ldquo;&#x2014;&rdquo; &lt;b&gt; &copy; &nosuch; &#99999999; AT&T",
      ),
    ).toEqual(["Tom & Jerry’s café “—” <b> © &nosuch; AT&T"])
  })

  it("puts words one space apart, however the page was written", () => {
    expect(shown("<p>\n   One  <b> two </b>\n\t three </p>")).toEqual([
      "One *two *three",
    ])
  })

  it("keeps the lines of a description that is not a web page", () => {
    expect(shown("One line.\nThe next.\n\nA new paragraph & more.\n")).toEqual([
      "One line.\nThe next.",
      "A new paragraph & more.",
    ])
  })

  it("keeps the addresses a phone can open and no others", () => {
    expect(
      shown(
        'See <a href="https://example.com/a?b=1&amp;c=2">the page</a>, <a href="javascript:alert(1)">this</a> or <a>that</a>.',
      ),
    ).toEqual(["See [the page](https://example.com/a?b=1&c=2), this or that."])
  })

  it("leaves out what a page does not show", () => {
    expect(
      shown(
        "<style>p { color: red }</style><!-- a <b>note --><p>Shown</p><script>if (a < b) alert('<p>no</p>')</script>",
      ),
    ).toEqual(["Shown"])
  })

  it("does not trip over marks that are never closed or never opened", () => {
    expect(shown("</b><p>One <i>two<p>three</i> four</div>")).toEqual([
      "One _two_",
      "_three_ four",
    ])
    expect(shown("5 < 6 and 7 > 2")).toEqual(["5 < 6 and 7 > 2"])
  })

  it("has nothing to draw for nothing", () => {
    expect(descriptionBlocks("")).toEqual([])
    expect(descriptionBlocks("<p>&nbsp;</p>")).toEqual([])
  })
})
