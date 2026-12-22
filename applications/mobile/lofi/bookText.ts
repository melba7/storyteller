// LOFI-FORK: the text of a book's chapters, for searching in it (see FORK.md).
//
// Pure rules. A chapter's page (XHTML) becomes the words it shows, and the places in them where
// the page's ids start: a synced book has an id for each sentence, which leads to its second in
// the audio. No parser of the whole page: a book has megabytes of it, and the phone reads all of
// them when the listener searches.

/** The words a page shows, and where in them each of its ids starts, in the page's order. */
export type ChapterText = { text: string; ids: { id: string; at: number }[] }

/** A comment, a tag with its attributes, or a character written as a code. */
const MARKUP =
  /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-zA-Z][\w:-]*)((?:[^<>"']|"[^"]*"|'[^']*')*)>|<[?!][^>]*>|&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi

/** Tags whose words the page does not show, or shows as a reading aid. */
const UNSEEN = new Set(["script", "style", "head", "title", "rt", "rp"])

/** Tags inside a line: a word may go on after them. */
const INLINE = new Set(
  "a abbr b big cite code del dfn em font i ins kbd mark q ruby rb s samp small span strike strong sub sup tt u var wbr".split(
    " ",
  ),
)

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "\u2014",
  ndash: "\u2013",
  hellip: "\u2026",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201c",
  rdquo: "\u201d",
  shy: "",
}

function character(code: number): string {
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
}

export function chapterText(page: string): ChapterText {
  const pieces: string[] = []
  const ids: ChapterText["ids"] = []
  let length = 0
  // A space is written only when a word follows it, so an id starts at its first letter.
  let gap = false
  const waiting: string[] = []
  let unseen = ""

  const add = (piece: string) => {
    for (const word of piece.split(/(\s+)/)) {
      if (word === "") continue
      if (/^\s/.test(word)) {
        gap = true
        continue
      }
      if (gap && length > 0) {
        pieces.push(" ")
        length += 1
      }
      gap = false
      for (const id of waiting.splice(0)) ids.push({ id, at: length })
      pieces.push(word)
      length += word.length
    }
  }

  const start = page.search(/<body[\s>]/i)
  let read = Math.max(start, 0)
  MARKUP.lastIndex = read
  for (
    let match = MARKUP.exec(page);
    match !== null;
    match = MARKUP.exec(page)
  ) {
    if (unseen === "") add(page.slice(read, match.index))
    read = MARKUP.lastIndex
    const [, close, name, attributes = "", decimal, hex, named] = match
    if (name !== undefined) {
      const tag = name.toLowerCase()
      const alone = attributes.endsWith("/")
      if (unseen !== "") {
        if (close && tag === unseen) unseen = ""
        continue
      }
      if (!close && !alone && UNSEEN.has(tag)) {
        unseen = tag
        continue
      }
      if (!INLINE.has(tag)) gap = true
      const id = close
        ? undefined
        : /(?:^|\s)id\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attributes)
      if (id) waiting.push(id[1] ?? id[2] ?? "")
    } else if (unseen === "") {
      if (decimal !== undefined) add(character(parseInt(decimal, 10)))
      else if (hex !== undefined) add(character(parseInt(hex, 16)))
      else if (named !== undefined) add(NAMED[named] ?? match[0])
    }
  }
  // What is left after the last tag; a tag that never ends is no text.
  if (unseen === "") add(page.slice(read).replace(/<[^>]*$/, ""))
  return { text: pieces.join(""), ids }
}

const APOSTROPHES = new Set("'\u2019\u2018`\u02bc")
/** Marks that are drawn as nothing: accents of their own, soft hyphens, joiners. */
const NOTHING = /[\p{M}\u00ad\u200b-\u200d\u2060\ufeff]/u
const WORD = /[\p{L}\p{N}]/u

/**
 * The text as the search compares it (the rules of `normalize` in modules/podcasts/fuzzySearch):
 * small letters without accents and apostrophes, and one space for everything between two words
 * and before the first. `from` tells for each letter where it stood in the text.
 */
export function foldText(text: string): { folded: string; from: Uint32Array } {
  const pieces: string[] = [" "]
  const from = [0]
  let gap = true
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    const letter = text[i]!
    let folded = ""
    if (code < 128) {
      if ((code >= 97 && code <= 122) || (code >= 48 && code <= 57)) {
        folded = letter
      } else if (code >= 65 && code <= 90) {
        folded = String.fromCharCode(code + 32)
      }
    } else if (NOTHING.test(letter)) {
      continue
    } else if (WORD.test(letter) || (code >= 0xd800 && code <= 0xdfff)) {
      folded = letter.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    }
    if (folded === "") {
      if (APOSTROPHES.has(letter) || gap) continue
      gap = true
      pieces.push(" ")
      from.push(i)
      continue
    }
    gap = false
    pieces.push(folded)
    for (let n = 0; n < folded.length; n++) from.push(i)
  }
  return { folded: pieces.join(""), from: Uint32Array.from(from) }
}
