import {
  MOST_WORDS,
  type Word,
  joined,
  opensName,
  placesOf,
  runAt,
  spaced,
  wordsOf,
  written,
} from "./adNameText"
// LOFI-FORK: who the ads of an episode are for (see FORK.md).
//
// An ad that the phone found by itself often has no name. Mostly its own words say one: after
// "brought to you by", in an address, or again and again. So the name is taken from the transcript
// between the ad's start and end. A wrong name is worse than none: where nothing is sure the row goes
// on saying "Ad". Apple's speech model writes most names with a capital, but not all of them, leaves
// out full stops, and an ad can begin in the middle of a sentence.
import {
  ADDRESS_STARTS,
  BEFORE_ADDRESS,
  CUES,
  FILLERS,
  HEARD_AT,
  NOBODY,
  SPOKEN_ENDING,
  WEAK_CUES,
} from "./adNameWords"
import { type FoundAd } from "./ads"
import { type TranscriptLine } from "./transcriptFormats"

/** A break with several ads names at most so many. */
const MOST_NAMES = 3
/** So often is a name said that no cue and no address names. */
const OFTEN = 3
/** So many words may stand between a cue and the name. */
const MOST_FILLERS = 8

interface Name {
  key: string
  /** The word where it stands. */
  at: number
  text: string
}

interface Site extends Name {
  /** The name is also said apart from the address. */
  isSaid: boolean
}

function sitesIn(words: readonly Word[]): Site[] {
  return words.flatMap((word, at): Site[] => {
    let key = word.site
    let text = key ?? ""
    if (word.key === "dotcom" || isSpokenDot(words, at)) {
      let from = at
      while (
        at - from < MOST_WORDS &&
        words[from - 1]?.end === "" &&
        !BEFORE_ADDRESS.has(words[from - 1]?.key ?? "")
      )
        from -= 1
      key = joined(words.slice(from, at))
      text = spaced(words.slice(from, at))
    }
    if (key === null || key.length < 3 || HEARD_AT.has(key)) return []
    const short = key.replace(ADDRESS_STARTS, "")
    const said = [key, short].find((one) => placesOf(one, words).length > 0)
    return [
      {
        key: said ?? key,
        at,
        text: written(said ?? key, words, text),
        isSaid: said !== undefined,
      },
    ]
  })
}

function isSpokenDot(words: readonly Word[], at: number): boolean {
  return (
    words[at]?.key === "dot" && SPOKEN_ENDING.test(words[at + 1]?.key ?? "")
  )
}

/** The name that stands after a cue whose last word is before `from`. */
function nameAfter(
  words: readonly Word[],
  from: number,
  sites: readonly Site[],
  own: Own,
): Name | null {
  let at = from
  if (words[at - 1]?.end === "stop") return null
  while (at - from < MOST_FILLERS) {
    const word = words[at]
    if (!word) return null
    if (opensName(words, at)) break
    // "NPR sponsor Harbor Bank": the network says whose sponsor it is.
    const isNetwork = own.has([word]) && words[at + 1]?.key === "sponsor"
    if (!FILLERS.has(word.key) && !isNetwork) break
    if (word.end === "stop") return null
    at += 1
  }
  const site = sites.find((one) => one.at === at)
  if (site) return site
  const opening = words.slice(at, opensName(words, at) ? at + 1 : at)
  const run = [...opening, ...runAt(words, at + opening.length)]
  if (run.length === 0) {
    // In small letters it is a name only when an address says so.
    const known = sites.find((one) =>
      [1, 2, 3].some(
        (count) => joined(words.slice(at, at + count)) === one.key,
      ),
    )
    return known ? { ...known, at } : null
  }
  const said =
    run.length <= MOST_WORDS
      ? run
      : // Too long for a name: the longest part of it that is said again.
        [3, 2, 1]
          .map((count) => run.slice(0, count))
          .find((part) => placesOf(joined(part), words).length > 1)
  return said ? { key: joined(said), at, text: spaced(said) } : null
}

/** The show itself, its hosts and their network: no ad is for them. */
interface Own {
  has: (words: readonly Pick<Word, "key">[]) => boolean
}

function ownNames(names: readonly string[]): Own {
  const own = names.map((name) =>
    wordsOf(name)
      .map(({ key }) => key)
      .filter((key) => key !== "the" && key !== "and"),
  )
  return {
    has: (words) => {
      const key = words.map((word) => word.key).join("")
      return own.some((parts) => {
        const whole = parts.join("")
        return (
          (whole.length > 3 && key.includes(whole)) ||
          whole === key ||
          words.every((word) => parts.includes(word.key))
        )
      })
    },
  }
}

/** A name in capitals that is said at least three times, once in the middle of a sentence. */
function oftenSaid(words: readonly Word[], own: Own): Name[] {
  const found = new Map<string, Name & { count: number; isSure: boolean }>()
  for (let at = 0; at < words.length; at++) {
    const run = runAt(words, at)
    if (run.length === 0) continue
    const key = joined(run)
    const known = found.get(key)
    const isSure = known?.isSure === true || words[at]?.first === false
    const text = spaced(run)
    if (run.length <= MOST_WORDS && !own.has(run) && !NOBODY.has(key))
      found.set(key, {
        ...(known ?? { key, at, text }),
        count: (known?.count ?? 0) + 1,
        isSure,
      })
    at += run.length - 1
  }
  const [most, next] = [...found.values()].sort(
    (one, two) => two.count - one.count,
  )
  if (!most || most.count < OFTEN || !most.isSure) return []
  return next && next.count === most.count ? [] : [most]
}

/**
 * Whether the sentence of the word at `at` speaks of sponsoring, as "Thanks to Rowanberry for
 * sponsoring this week's show" does. Somebody who is thanked in the sentence before an ad is not
 * its advertiser.
 */
function sponsorsIn(words: readonly Word[], at: number): boolean {
  let from = at
  while (from > 0 && words[from - 1]?.end !== "stop") from -= 1
  let to = at
  while (to < words.length - 1 && words[to]?.end !== "stop") to += 1
  return words
    .slice(from, to + 1)
    .some(({ key }) => /^(?:sponsor|support)/.test(key))
}

/**
 * Who an ad with these words is for, "Claude", or of a break with several ads up to three names,
 * "Claude, Squarespace". Empty when nothing is sure. `own` are the show's own names.
 */
export function namesInAd(text: string, own: readonly string[]): string {
  const words = wordsOf(text)
  const ours = ownNames(own)
  const isOurs = ({ key, text }: Name) =>
    ours.has([{ key }]) || ours.has(wordsOf(text))
  const sites = sitesIn(words).filter((site) => !isOurs(site))
  // The cues are looked for in the plain words, with a space between two.
  const plain = words.map(({ key }) => key).join(" ")
  const after = (cues: readonly RegExp[]) =>
    cues.flatMap((cue) =>
      [...plain.matchAll(cue)].flatMap((match) => {
        if (plain.slice(0, match.index).endsWith("special ")) return []
        const until = plain.slice(0, match.index + match[0].length)
        const name = nameAfter(words, until.split(" ").length, sites, ours)
        return name && !isOurs(name) && !NOBODY.has(name.key) ? [name] : []
      }),
    )
  const weak = after(WEAK_CUES).filter(
    ({ key, at }) =>
      sponsorsIn(words, at) ||
      placesOf(key, words).length > 1 ||
      sites.some((site) => site.key === key),
  )
  const sure = [...after(CUES), ...weak, ...sites.filter((site) => site.isSaid)]
  const names = sure.length > 0 ? sure : loneSite(sites)
  const found = names.length > 0 ? names : oftenSaid(words, ours)
  const kept: Name[] = []
  for (const name of found.sort((one, other) => one.at - other.at)) {
    const isKnown = kept.some(
      ({ key }) => key.includes(name.key) || name.key.includes(key),
    )
    if (!isKnown) kept.push(name)
  }
  return kept
    .slice(0, MOST_NAMES)
    .map(({ key, text }) => written(key, words, text))
    .join(", ")
}

/** An address whose name is said nowhere else counts when it is the only one. */
function loneSite(sites: Site[]): Name[] {
  return new Set(sites.map(({ key }) => key)).size === 1
    ? sites.slice(0, 1)
    : []
}

type Ad = Pick<FoundAd, "kind" | "confidence" | "advertiser">

/**
 * An ad on the list of an episode (guesses are not) that no finder gave a name. What a show says
 * about itself is no ad for anybody.
 */
export function isNameless({ kind, confidence, advertiser }: Ad): boolean {
  return kind === "ad" && confidence !== "guess" && advertiser === ""
}

/** The names of an episode's nameless ads by where they start, from the words said in each. */
export function adNames(
  ads: readonly (Ad & Pick<FoundAd, "start" | "end">)[],
  lines: readonly TranscriptLine[],
  own: readonly string[],
): Map<number, string> {
  const names = new Map<number, string>()
  for (const ad of ads.filter(isNameless)) {
    // A line that lies on the ad's edge belongs to it when its middle does.
    const words = lines
      .filter(({ start, end }) => {
        const middle = (start + end) / 2
        return middle >= ad.start && middle <= ad.end
      })
      .map(({ text }) => text)
    const name = namesInAd(words.join(" "), own)
    if (name !== "") names.set(ad.start, name)
  }
  return names
}
