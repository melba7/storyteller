// LOFI-FORK: "Ask anything" about a book without spoilers (see FORK.md).
//
// Pure rules: which words of the book a question is answered from, and how the answer is read.
// Only words up to the listener's place are ever chosen, unless they ask about the whole book, so
// the phone's model cannot give away what comes later. The model is a small one and reads only a
// few pages, so the passages that share the question's rarest words are picked, together with the
// last ones before the place, which hold the scene the listener is in.
import { tokens } from "@/modules/podcasts/fuzzySearch"

import { type Place } from "./bookSearch"

/** A part of the book that an answer may come from. `at` and `end` are letters of its chapter. */
export type Passage = { chapter: number; at: number; end: number; text: string }

/** The letters of one passage: about a paragraph or two. */
const PIECE = 700
/** The passages just before the place that are always read: the scene the listener is in. */
const RECENT = 2
/** The most passages and letters in one question. The phone's model reads about 4,000 tokens. */
const MOST = 6
const LETTERS = 4800
/** Chinese, Japanese and Korean letters say as much as four of others, and cost the model as much. */
const HEAVY = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g

/** A sentence with its marks and the space after it, or what is left without a mark. */
const SENTENCE =
  /[^.!?\u2026\u3002\uff01\uff1f]*[.!?\u2026\u3002\uff01\uff1f]+[\p{Pe}\p{Pf}"']*\s*|[^.!?\u2026\u3002\uff01\uff1f]+$/gu

/** Words that say nothing about where in a book the answer is. */
const SMALL = new Set(
  (
    "the a an and or but of to in on at by for with from about into over after before is are was " +
    "were be been being am do does did done have has had having this that these those there here " +
    "what who whom whose which why how when where whats whos wheres hows does dont didnt cant " +
    "i me my we our you your he him his she her it its they them their not no yes so as if then " +
    "than too very can could would should will shall may might must just still again ever even " +
    "happen happens happened happening story book chapter tell remind say said mean means again"
  ).split(" "),
)

/** The words of a text as the passages are compared: plain, and without a last "s". */
function words(text: string): string[] {
  return tokens(text).map((word) =>
    word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word,
  )
}

/** The chapter's text up to `to` in passages of about `size` letters, cut between sentences. */
function cut(
  chapter: number,
  text: string,
  to: number,
  size: number,
): Passage[] {
  const passages: Passage[] = []
  let at = 0
  let end = 0
  for (const sentence of text.slice(0, to).match(SENTENCE) ?? []) {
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

/**
 * The passages a question is answered from, in the book's order. They end at the listener's place
 * (its `end`: what is on the screen has been read), or at the book's end when `whole` is asked for.
 */
export function askPassages(
  chapters: readonly { text: string }[],
  place: Place,
  question: string,
  whole = false,
): Passage[] {
  const sample = chapters[place.chapter]?.text ?? ""
  const heavy = (sample.match(HEAVY)?.length ?? 0) > sample.length / 4
  const weight = heavy ? 4 : 1
  const all: Passage[] = []
  for (const [index, { text }] of chapters.entries()) {
    if (index > place.chapter && !whole) break
    const to = index === place.chapter && !whole ? place.end : text.length
    all.push(...cut(index, text, to, PIECE / weight))
  }
  // The passages up to the place, the last of them being the scene the listener is in.
  const recent = all.filter(
    ({ chapter, at }) =>
      chapter < place.chapter || (chapter === place.chapter && at < place.end),
  ).length
  if (all.length === 0) return []

  const chosen = new Set<number>()
  for (let i = Math.max(0, recent - RECENT); i < recent; i++) chosen.add(i)

  const wanted = [...new Set(words(question))].filter(
    (word) => word.length > 1 && !SMALL.has(word),
  )
  if (wanted.length > 0) {
    const has = all.map((each) => new Set(words(each.text)))
    // A word that is in few passages, like a name, says most about where the answer is.
    const rare = wanted.map((word) => {
      const count = has.filter((set) => set.has(word)).length
      return count === 0 ? 0 : Math.log(1 + all.length / count)
    })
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
    let letters = [...chosen].reduce((sum, i) => sum + all[i]!.text.length, 0)
    for (const { index } of scored) {
      if (chosen.size >= MOST) break
      const length = all[index]!.text.length
      if (chosen.has(index) || letters + length > LETTERS / weight) continue
      chosen.add(index)
      letters += length
    }
  }
  return [...chosen].sort((a, b) => a - b).map((i) => all[i]!)
}

/** A passage's number in an answer, as the model is asked to give them: "[2]" or "[1, 3]". */
const CITED = /\s*\[(\d{1,2}(?:\s*[,;]\s*\d{1,2})*)\]/g

/**
 * The answer without its passage numbers, and the passages (counted from 0) it names. An answer
 * that names none, or only numbers there are no passages for, came from all of them.
 */
export function readAnswer(
  answer: string,
  passages: number,
): { text: string; cited: number[] } {
  const cited = new Set<number>()
  const text = answer
    .replaceAll("**", "")
    .replace(CITED, (_, list: string) => {
      for (const each of list.split(/[,;]/)) {
        const number = Number(each.trim())
        if (number >= 1 && number <= passages) cited.add(number - 1)
      }
      return ""
    })
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .trim()
  const all = Array.from({ length: passages }, (_, i) => i)
  return {
    text,
    cited: cited.size > 0 ? [...cited].sort((a, b) => a - b) : all,
  }
}
