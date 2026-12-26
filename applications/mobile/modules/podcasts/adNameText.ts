// LOFI-FORK: an ad's words, and the names among them (see adNames.ts, FORK.md).
import { COMMON, FILLERS, WHOLE, WRITTEN } from "./adNameWords"
import { foldText } from "./transcriptLines"

/** A name has at most so many words. */
export const MOST_WORDS = 3

export interface Word {
  text: string
  /** Its letters alone: "Squarespace's" and "squarespace," are both "squarespace". */
  key: string
  /** What follows it: a full stop, another sign, or the next word. A name ends at both signs. */
  end: "stop" | "pause" | ""
  /** It begins a sentence, so it has a capital in any case. */
  first: boolean
  /** The name in it when it is an address, "claude" for "claude.ai/new". */
  site: string | null
}

const keyOf = (text: string) => foldText(text).replace(/[^a-z0-9]/g, "")

export function wordsOf(text: string): Word[] {
  const words: Word[] = []
  const all = text.split(/\s+/).filter((raw) => raw !== "")
  for (const [at, raw] of all.entries()) {
    const bare = raw.replace(/^[^\p{L}\p{N}&]+|[^\p{L}\p{N}&]+$/gu, "")
    const site = raw.includes("@") ? undefined : WRITTEN.exec(bare)?.[1]
    const root = bare.replace(/['’]s$/i, "")
    const key = root === "&" ? "and" : keyOf(root)
    const before = words.at(-1)
    if (key === "") {
      if (before) before.end ||= "pause"
      continue
    }
    const after = raw.slice(raw.lastIndexOf(bare) + bare.length)
    // "Claude's makers" is about Claude. "Dick's Sporting Goods" and "McDonald's." are names.
    const owns =
      root !== bare && after === "" && /^[^\p{Lu}]/u.test(all[at + 1] ?? "")
    words.push({
      text: owns ? root : bare,
      key,
      end: /[.?!]/.test(after) ? "stop" : after || owns ? "pause" : "",
      first: !before || before.end === "stop",
      site: site ? keyOf(site.split(".").at(-1) ?? "") : null,
    })
  }
  return words
}

export const isCapital = ({ text }: Word) => text !== text.toLowerCase()
/** A word that can be in a name. A number can only stand beside one that has a capital. */
const isNamed = (word: Word | undefined): word is Word =>
  word !== undefined &&
  word.site === null &&
  !COMMON.has(word.key) &&
  (isCapital(word) || /^\d/.test(word.text))

export const joined = (words: readonly Word[]) =>
  words.map(({ key }) => key).join("")

/**
 * "New" of "New Balance", "Our" of "Our Place": such a word belongs to the name behind it when it
 * has a capital in the middle of a sentence.
 */
export function opensName(words: readonly Word[], at: number): boolean {
  const [word, next] = words.slice(at, at + 2)
  if (!word || !next || word.first || word.end !== "") return false
  const isPlain = ({ key }: Word) => FILLERS.has(key) || COMMON.has(key)
  return (
    word.key !== "the" &&
    isPlain(word) &&
    isCapital(word) &&
    !isPlain(next) &&
    isCapital(next)
  )
}

/** "One" of "Capital One": elsewhere it begins a sentence whose full stop is missing. */
const endsName = (words: readonly Word[], at: number) =>
  WHOLE.has(joined(words.slice(Math.max(0, at - 1), at + 1)))

/** As many words from `at` on as have a capital side by side. */
function capitalsAt(words: readonly Word[], at: number): Word[] {
  let to = at
  while (isNamed(words[to]) || (to > at && endsName(words, to))) {
    to += 1
    if (words[to - 1]?.end !== "") break
  }
  const run = words.slice(at, to)
  return run.some(isCapital) ? run : []
}

/** The words of the name that begins at `at`: none, one or more. */
export function runAt(words: readonly Word[], at: number): Word[] {
  const run = capitalsAt(words, at)
  const joins = words[at + 1]?.key === "and" || words[at + 1]?.key === "of"
  if (run.length !== 1 || run[0]?.end !== "" || !joins) return run
  // "Alder & Finch", "Bank of America" are one name. "Claude and Mint Mobile" are two.
  return capitalsAt(words, at + 2).length === 1 ? words.slice(at, at + 3) : run
}

/** Where these letters are said as one to three words, addresses left out. */
export function placesOf(key: string, words: readonly Word[]): Word[][] {
  const places: Word[][] = []
  for (let at = 0; at < words.length; at++) {
    for (let count = 1; count <= MOST_WORDS; count++) {
      const said = words.slice(at, at + count)
      if (said.length < count || said.some(({ site }) => site !== null)) break
      const isAddress = words[at + count]?.key === "dot"
      if (joined(said) === key && !isAddress) places.push(said)
    }
  }
  return places
}

export const spaced = (words: readonly Word[]) =>
  words.map(({ text }) => text).join(" ")

/** As the transcript writes it most often, with a capital if it has none there. */
export function written(
  key: string,
  words: readonly Word[],
  fallback: string,
): string {
  const forms = placesOf(key, words)
    .filter((said) => said.some(isCapital))
    .map(spaced)
  // "McDonald's" lost its end where another word follows.
  const weight = (form: string) =>
    forms.filter((one) => one === form).length + (/['’]s$/.test(form) ? 100 : 0)
  const best = forms.sort((one, other) => weight(other) - weight(one))[0]
  return (
    best ?? fallback.replace(/(^| )[a-z]/g, (letter) => letter.toUpperCase())
  )
}
