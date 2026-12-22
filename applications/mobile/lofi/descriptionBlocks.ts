// LOFI-FORK: reads a book's description, which is a small web page or plain text, into blocks of
// text that DescriptionText.tsx draws (see FORK.md). Only what descriptions use is read: what is
// not known here shows as its words alone.

export type DescriptionRun = {
  text: string
  bold?: true
  italic?: true
  link?: string
}

/** A paragraph, or a row of a list, which has a mark in front. */
export type DescriptionBlock = { mark?: string; runs: DescriptionRun[] }

const BLOCKS =
  /^(address|article|aside|blockquote|center|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|ol|p|pre|section|table|tr|ul)$/
const HEADING = /^h[1-6]$/
const BOLD = /^(b|strong)$/
const ITALIC = /^(i|em|cite)$/

// In turn: a comment, what a page does not show, a mark (its slash, name and the rest), text.
const PIECES =
  /<!--[\s\S]*?-->|<(script|style|head|title)\b[\s\S]*?<\/\1\s*>|<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</gi

/** The names of the characters 160 to 255, in order. */
const LATIN =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(
    " ",
  )
/** The characters old pages mean by the numbers 128 to 159. */
const WINDOWS = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ"
const NAMES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  bull: "•",
  hellip: "…",
  dagger: "†",
  Dagger: "‡",
  trade: "™",
  euro: "€",
  OElig: "Œ",
  oelig: "œ",
  Scaron: "Š",
  scaron: "š",
  ...Object.fromEntries(
    LATIN.map((name, index) => [name, String.fromCharCode(160 + index)]),
  ),
}

function numbered(code: number): string {
  if (code >= 128 && code < 160) return WINDOWS.charAt(code - 128)
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
}

/** The text with "&eacute;", "&#8217;" and the like as the characters they stand for. */
function decoded(text: string): string {
  return text
    .replace(
      /&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);/gi,
      (sign, name: string) =>
        name.startsWith("#")
          ? numbered(
              /^#x/i.test(name)
                ? parseInt(name.slice(2), 16)
                : parseInt(name.slice(1), 10),
            )
          : (NAMES[name] ?? sign),
    )
    .replace(/\u00a0/g, " ")
}

/** The address of a link that a phone can open. */
function address(attributes: string): string | undefined {
  const found = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(
    attributes,
  )
  const link = decoded(found?.[1] ?? found?.[2] ?? found?.[3] ?? "").trim()
  return /^(https?:\/\/|mailto:)/i.test(link) ? link : undefined
}

/** Plain text: a paragraph ends at an empty line. */
function plainBlocks(text: string): DescriptionBlock[] {
  return decoded(text)
    .replace(/[ \t]+/g, " ")
    .split(/\r?\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "")
    .map((paragraph) => ({ runs: [{ text: paragraph }] }))
}

/** The description's blocks, in order, without empty ones. */
export function descriptionBlocks(description: string): DescriptionBlock[] {
  if (!/<\/?[a-z][^>]*>/i.test(description)) return plainBlocks(description)

  const blocks: DescriptionBlock[] = []
  const lists: { numbered: boolean; rows: number }[] = []
  let runs: DescriptionRun[] = []
  let mark: string | undefined
  let bold = 0
  let italic = 0
  let heading = false
  let link: string | undefined

  function add(words: string) {
    const last = runs.at(-1)
    // One space between words, and none where a line starts.
    const open = last === undefined || /\s$/.test(last.text)
    const text = open ? words.replace(/^ +/, "") : words
    if (text === "") return
    const style = {
      ...(bold > 0 || heading ? { bold: true as const } : {}),
      ...(italic > 0 ? { italic: true as const } : {}),
      ...(link ? { link } : {}),
    }
    if (
      last &&
      last.bold === style.bold &&
      last.italic === style.italic &&
      last.link === style.link
    ) {
      last.text += text
    } else {
      runs.push({ text, ...style })
    }
  }

  function endBlock() {
    const last = runs.at(-1)
    if (last) last.text = last.text.trimEnd()
    const kept = runs.filter((run) => run.text !== "")
    runs = []
    if (kept.length === 0) return
    blocks.push({ ...(mark ? { mark } : {}), runs: kept })
    mark = undefined
  }

  function lineBreak() {
    const last = runs.at(-1)
    if (!last) return
    last.text = last.text.replace(/ +$/, "")
    if (last.text.endsWith("\n")) endBlock()
    else last.text += "\n"
  }

  for (const [piece, , slash, tag, attributes = ""] of description.matchAll(
    PIECES,
  )) {
    if (tag === undefined) {
      if (piece === "<" || !piece.startsWith("<")) {
        add(decoded(piece).replace(/\s+/g, " "))
      }
      continue
    }
    const name = tag.toLowerCase()
    const opens = slash === ""
    if (BLOCKS.test(name)) endBlock()
    if (name === "br") lineBreak()
    else if (BOLD.test(name)) bold = Math.max(0, bold + (opens ? 1 : -1))
    else if (ITALIC.test(name)) italic = Math.max(0, italic + (opens ? 1 : -1))
    else if (HEADING.test(name)) heading = opens
    else if (name === "a") link = opens ? address(attributes) : undefined
    else if (name === "td" || name === "th") add(" ")
    else if (name === "ul" || name === "ol") {
      mark = undefined
      if (opens) lists.push({ numbered: name === "ol", rows: 0 })
      else lists.pop()
    } else if (name === "li") {
      const list = lists.at(-1)
      if (opens && list) list.rows += 1
      mark = opens ? (list?.numbered ? `${list.rows}.` : "•") : undefined
    }
  }
  endBlock()
  return blocks
}
