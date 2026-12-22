// LOFI-FORK: the text of a book's chapters, for searching in it (see FORK.md).
import { describe, expect, it } from "vitest"

import { chapterText, foldText } from "./bookText"

const page = `<?xml version="1.0"?>
<html xmlns="http://www.w3.org/1999/xhtml">
  <head><title>Not this</title><style>p { color: red }</style></head>
  <body id="top">
    <!-- <p>nor this</p> -->
    <h1><span id="s0">The Light</span></h1>
    <p><span id="s1">The lamp had <em>burned</em> for
      eleven winters.</span> <span id="s2">Ada&#8217;s mother&nbsp;knew &amp; said so.</span></p>
    <script>var a = "<p>never</p>"</script>
    <p><span id='s3'>Caf&#xE9; <ruby>漢字<rt>kanji</rt></ruby></span></p>
  </body>
</html>`

describe("chapterText", () => {
  it("reads what the page shows, one space between words", () => {
    expect(chapterText(page).text).toBe(
      "The Light The lamp had burned for eleven winters. " +
        "Ada\u2019s mother knew & said so. Caf\u00e9 \u6f22\u5b57",
    )
  })

  it("keeps where each id starts", () => {
    const { text, ids } = chapterText(page)
    const starts = Object.fromEntries(
      ids.map(({ id, at }) => [id, text.slice(at, at + 9)]),
    )
    expect(starts).toEqual({
      top: "The Light",
      s0: "The Light",
      s1: "The lamp ",
      s2: "Ada\u2019s mot",
      s3: "Caf\u00e9 \u6f22\u5b57",
    })
  })

  it("reads words that a tag cuts in two as one", () => {
    expect(chapterText("<body><p><b>O</b>nce</p><p>upon</p></body>").text).toBe(
      "Once upon",
    )
  })

  it("reads a page that is cut off as far as it goes", () => {
    expect(chapterText("<body><p>Half a <b").text).toBe("Half a")
    expect(chapterText("").text).toBe("")
  })
})

describe("foldText", () => {
  it("leaves out case, accents, apostrophes and other marks", () => {
    expect(
      foldText("\u201cDon\u2019t,\u201d she said \u2014 CAF\u00c9!").folded,
    ).toBe(" dont she said cafe ")
  })

  it("knows for each letter where it stood", () => {
    const text = "A \u2014 b\u00e9 c"
    const { folded, from } = foldText(text)
    expect(folded).toBe(" a be c")
    expect([...folded].map((_, i) => text[from[i]!])).toEqual([
      "A",
      "A",
      " ",
      "b",
      "\u00e9",
      " ",
      "c",
    ])
  })
})
