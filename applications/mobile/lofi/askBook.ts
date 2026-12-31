// LOFI-FORK: "Ask anything" about a book without spoilers (see FORK.md).
//
// Pure rules: which words of the book a question is answered from, and how the answer is read.
// Only words up to the listener's place are ever chosen, unless they ask about the whole book, so
// the phone's model cannot give away what comes later. The model is a small one and reads only a
// few pages, so it gets the passages that matter: the last ones before the place, which hold the
// scene the listener is in; those that share the question's rarest words, each with the passage
// before it, which says who "he" is; and the first passage with the rarest of them, where a person
// or a thing is brought in.
import { tokens } from "@/modules/podcasts/fuzzySearch"

import { type Place } from "./bookSearch"

/** A part of the book that an answer may come from. `at` and `end` are letters of its chapter. */
export type Passage = { chapter: number; at: number; end: number; text: string }

/** The letters of one passage: about a paragraph or two. */
const PIECE = 700
/** The passages just before the place that are always read: the scene the listener is in. */
const RECENT = 2
/** The passages found by their words that also bring the passage before them. */
const WITH_BEFORE = 2
/**
 * The most passages and letters in one question. The phone's model reads 4,096 tokens in all, about
 * four letters each in English; the instructions, an earlier question and the answer need the rest.
 */
const MOST = 9
export const LETTERS = 7200
/** Chinese, Japanese and Korean letters say as much as four of others, and cost the model as much. */
const HEAVY = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g

/** A sentence with its marks and the space after it, or what is left without a mark. */
const SENTENCE =
  /[^.!?\u2026\u3002\uff01\uff1f]*[.!?\u2026\u3002\uff01\uff1f]+[\p{Pe}\p{Pf}"']*\s*|[^.!?\u2026\u3002\uff01\uff1f]+$/gu

/**
 * Words that say nothing about where in a book the answer is, and words that only ask about the
 * moment the listener is in ("now", "this scene"): the passages just before the place answer those.
 */
const SMALL = new Set(
  (
    "the a an and or but of to in on at by for with from about into over after before is are was " +
    "were be been being am do does did done doing have has had having this that these those there " +
    "here what who whom whose which why how when where whats whos wheres hows whys dont doesnt " +
    "didnt cant isnt wasnt i me my we our you your he him his she her it its they them their not " +
    "no yes so as if then than too very can could would should will shall may might must just " +
    "still again ever even also really happen happens happened happening story book chapter " +
    "tell remind say said mean means right now currently scene page moment going go goes went " +
    "thing things someone something somebody anyone anything everyone one ones get got"
  ).split(" "),
)

/**
 * A word as passages are compared: plain, and in English without the end that only says when or how
 * many ("wanted" and "wants" find "want", "ships" finds "ship"). Other languages keep their words.
 */
function stem(word: string): string {
  if (!/^[a-z]{5,}$/.test(word)) {
    return word.length > 3 && word.endsWith("s") && !word.endsWith("ss")
      ? word.slice(0, -1)
      : word
  }
  for (const end of ["ing", "ed", "es", "ly", "s"]) {
    if (end === "s" && word.endsWith("ss")) continue
    if (word.endsWith(end) && word.length - end.length >= 3) {
      return word.slice(0, -end.length)
    }
  }
  return word
}

const words = (text: string): string[] => tokens(text).map(stem)

/** The words of a question that tell where its answer is. Small words are left out before the cut. */
export function askingWords(question: string): string[] {
  return [
    ...new Set(
      tokens(question)
        .filter((word) => word.length > 1 && !SMALL.has(word))
        .map(stem),
    ),
  ]
}

/** A chapter cut into passages, with the words of each, kept from one question to the next. */
type Cut = { passages: Passage[]; words: Set<string>[] }
const cuts = new WeakMap<object, Map<number, Cut>>()

/** The text from `from` to `to` in passages of about `size` letters, cut between sentences. */
function cutText(
  chapter: number,
  text: string,
  from: number,
  to: number,
  size: number,
): Passage[] {
  const passages: Passage[] = []
  let at = from
  let end = from
  for (const sentence of text.slice(from, to).match(SENTENCE) ?? []) {
    end += sentence.length
    if (end - at >= size) {
      passages.push({ chapter, at, end, text: text.slice(at, end).trim() })
      at = end
    }
  }
  if (end > at) {
    passages.push({ chapter, at, end, text: text.slice(at, end).trim() })
  }
  return passages.filter((each) => each.text !== "")
}

function wholeCut(chapter: { text: string }, index: number, size: number): Cut {
  let bySize = cuts.get(chapter)
  if (!bySize) cuts.set(chapter, (bySize = new Map()))
  let cut = bySize.get(size)
  if (!cut) {
    const passages = cutText(index, chapter.text, 0, chapter.text.length, size)
    cut = { passages, words: passages.map((each) => new Set(words(each.text))) }
    bySize.set(size, cut)
  }
  return cut
}

/** The chapter's passages up to `to`: the kept ones that end before it, and what is left. */
function cutUpTo(
  chapter: { text: string },
  index: number,
  to: number,
  size: number,
): Cut {
  const whole = wholeCut(chapter, index, size)
  if (to >= chapter.text.length) return whole
  const keep = whole.passages.filter((each) => each.end <= to).length
  const from = whole.passages[keep - 1]?.end ?? 0
  const rest = cutText(index, chapter.text, from, to, size)
  return {
    passages: [...whole.passages.slice(0, keep), ...rest],
    words: [
      ...whole.words.slice(0, keep),
      ...rest.map((each) => new Set(words(each.text))),
    ],
  }
}

export type AskOptions = {
  /** Read the whole book: "No spoilers" is off. */
  whole?: boolean
  /** The question before, for one like "Why did he do that?" that names nobody. */
  earlier?: string
  /** The most letters, less when the model would not read them all. */
  letters?: number
  /** The most passages, and how many of them are the scene just before the place. */
  most?: number
  recent?: number
}

/**
 * The passages a question is answered from, in the book's order. They end at the listener's place
 * (its `end`: what is on the screen has been read), or at the book's end when `whole` is asked for.
 */
export function askPassages(
  chapters: readonly { text: string }[],
  place: Place,
  question: string,
  {
    whole = false,
    earlier = "",
    letters = LETTERS,
    most = MOST,
    recent: before = RECENT,
  }: AskOptions = {},
): Passage[] {
  const sample = chapters[place.chapter]?.text ?? ""
  const heavy = (sample.match(HEAVY)?.length ?? 0) > sample.length / 4
  const weight = heavy ? 4 : 1
  const size = PIECE / weight
  const budget = letters / weight
  const all: Passage[] = []
  const has: Set<string>[] = []
  for (const [index, chapter] of chapters.entries()) {
    if (index > place.chapter && !whole) break
    const to = index === place.chapter && !whole ? place.end : Infinity
    const cut = cutUpTo(chapter, index, to, size)
    all.push(...cut.passages)
    has.push(...cut.words)
  }
  if (all.length === 0) return []
  // The passages up to the place, the last of them being the scene the listener is in.
  const recent = all.filter(
    ({ chapter, at }) =>
      chapter < place.chapter || (chapter === place.chapter && at < place.end),
  ).length

  const chosen = new Set<number>()
  let used = 0
  const choose = (index: number) => {
    const length = all[index]?.text.length ?? Infinity
    if (chosen.has(index) || chosen.size >= most || used + length > budget) {
      return false
    }
    chosen.add(index)
    used += length
    return true
  }
  for (let i = recent - 1; i >= Math.max(0, recent - before); i--) choose(i)

  let wanted = askingWords(question)
  if (wanted.length === 0) wanted = askingWords(earlier)
  if (wanted.length === 0) return ordered(all, chosen)

  // A word that is in few passages, like a name, says most about where the answer is.
  const counts = wanted.map((word) => has.filter((set) => set.has(word)).length)
  const rare = counts.map((count) =>
    count === 0 ? 0 : Math.log(1 + all.length / count),
  )
  const scored = has
    .map((set, index) => ({
      index,
      score: wanted.reduce(
        (sum, word, w) => sum + (set.has(word) ? rare[w]! : 0),
        0,
      ),
    }))
    .filter(({ score }) => score > 0)
    // The later of two passages that share as many words wins: it knows more of the story.
    .sort((a, b) => b.score - a.score || b.index - a.index)

  // Where the rarest word that the book has is first met: who a person is, what a thing is.
  const rarest = rare.indexOf(Math.max(...rare))
  if (rare[rarest]! > 0) {
    const first = has.findIndex((set) => set.has(wanted[rarest]!))
    if (first !== -1) choose(first)
  }
  for (const [n, { index }] of scored.entries()) {
    if (chosen.size >= most) break
    if (choose(index) && n < WITH_BEFORE && index > 0) choose(index - 1)
  }
  return ordered(all, chosen)
}

function ordered(all: Passage[], chosen: Set<number>): Passage[] {
  return [...chosen].sort((a, b) => a - b).map((i) => all[i]!)
}

/**
 * The passage with what comes before and after it in its chapter, a paragraph or two each way,
 * cut between sentences. `to` is where the reader is in this chapter: nothing after it is shown.
 */
export function passageAround(
  text: string,
  { at, end }: { at: number; end: number },
  to = Infinity,
  more = 600,
): { before: string; passage: string; after: string } {
  const last = Math.min(text.length, to)
  const stop = Math.min(end, last)
  let start = Math.max(0, at - more)
  if (start > 0) {
    // A sentence that ends just before the cut still counts as a place to start.
    const from = Math.max(0, start - 3)
    const next = SENTENCE_START.exec(text.slice(from, at))
    start = next ? from + next.index + next[0].length : at
  }
  let finish = Math.min(last, stop + more)
  if (finish < last) {
    const ends = [
      ...text.slice(stop, finish).matchAll(/[.!?…]["'\u201d\u2019]?(?=\s)/g),
    ]
    const cut = ends.at(-1)
    finish = cut ? stop + cut.index + cut[0].length : stop
  }
  return {
    before: text.slice(start, at).trimStart(),
    passage: text.slice(at, stop),
    after: text.slice(stop, finish).trimEnd(),
  }
}

/** The space after a sentence's end, where the next one starts. */
const SENTENCE_START = /[.!?…]["'\u201d\u2019]?\s/

/** A passage's number in an answer, as the model is asked to give them: "[2]" or "[1, 3]". */
const CITED = /\s*\[(\d{1,2}(?:\s*[,;]\s*\d{1,2})*)\]/g

/**
 * The answer without its passage numbers, and the passages (counted from 0) it names. An answer
 * that names none, like "That has not come up yet", has no sources.
 */
export function readAnswer(
  answer: string,
  passages: number,
): { text: string; cited: number[] } {
  const cited = new Set<number>()
  const take = (said: string) =>
    said.replace(CITED, (_, list: string) => {
      for (const each of list.split(/[,;]/)) {
        const number = Number(each.trim())
        if (number >= 1 && number <= passages) cited.add(number - 1)
      }
      return ""
    })
  // The model first copies the sentences it answers from ("Quotes:"), then answers ("Answer:").
  // Only the answer is shown; the quotes say which passages it came from. A small model may
  // start over after its answer, so that is cut off.
  const plain = answer.replaceAll("**", "")
  const start = /^[ \t]*Answer:/im.exec(plain)
  let said = plain
  if (start) {
    take(plain.slice(0, start.index))
    said = plain.slice(start.index + start[0].length)
    const again = /^[ \t]*Quotes:/im.exec(said)
    if (again) said = said.slice(0, again.index)
  } else {
    // It ran out of words before answering: the sentences it copied are still true.
    said = plain
      .replace(/^[ \t]*Quotes:[ \t]*/im, "")
      .replace(/^[ \t]*[*-][ \t]+/gm, "")
  }
  const text = take(said)
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .trim()
  return { text, cited: [...cited].sort((a, b) => a - b) }
}

/**
 * A source's name: its chapter and its first words, without a chapter's number or the marks of
 * speech it may start with ("2 On the day…", "“Why do you…").
 */
export function sourceLabel(chapter: string | undefined, text: string): string {
  const start = text.replace(
    /^[\s\d.:\u2013\u2014"'\u201c\u201d\u2018\u2019\u00ab\u00bb]+/,
    "",
  )
  const words = (start || text).split(/\s+/).slice(0, 5).join(" ")
  return chapter ? `${chapter} · “${words}…”` : `“${words}…”`
}
