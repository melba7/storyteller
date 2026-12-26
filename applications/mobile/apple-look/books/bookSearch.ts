// LOFI-FORK: what Books' Search finds (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app. Upstream's own search
// (hooks/useBookSearch.ts) wants all words in one place: "ellison salt" finds nothing there.
import { type BookGroup } from "@/apple-look/bookRoutes"
import { type BookWithRelations } from "@/database/books"
import { type UUID } from "@/uuid"

type Book = Pick<
  BookWithRelations,
  | "uuid"
  | "title"
  | "subtitle"
  | "authors"
  | "narrators"
  | "series"
  | "collections"
  | "tags"
>

/** An author, a series or a tag whose name fits, and how many books it has. */
export interface FoundGroup {
  group: BookGroup
  uuid: UUID
  name: string
  count: number
}

/** Small letters without accents, so "Jose" finds "José". */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

const wordsOf = (text: string) =>
  plain(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "")

const cutNames = new Map<string, string[]>()

/**
 * The words of a name, and those with a sign in them in one piece too: "Ender's" is found by
 * "enders", "J. K." by "jk" and "Spider-Man" by "spiderman". Every name is cut only once, because
 * the search runs at each letter.
 */
function wordsIn(name: string): string[] {
  const before = cutNames.get(name)
  if (before) return before
  const words = plain(name)
    .replace(/\b(\p{L})\.\s*(?=\p{L}\.)/gu, "$1")
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]+/gu, ""))
  const all = [...wordsOf(name), ...words]
  cutNames.set(name, all)
  return all
}

/** How well a word that was typed fits the words of a name: whole, its beginning, or inside. */
function fits(term: string, words: readonly string[]): number {
  let best = 0
  for (const word of words) {
    if (word === term) return 1
    if (word.startsWith(term)) best = Math.max(best, 0.8)
    else if (term.length > 1 && word.includes(term)) best = Math.max(best, 0.3)
  }
  return best
}

const names = (things: readonly { name: string }[]) =>
  things.flatMap(({ name }) => wordsIn(name))

/** Every word has to fit somewhere. A title counts more than who wrote it, and that more than a tag. */
function scoreOf(book: Book, terms: readonly string[]): number {
  const places = [
    [3, wordsIn(`${book.title} ${book.subtitle ?? ""}`)],
    [2, names(book.authors)],
    [1.5, names(book.series)],
    [1.2, names(book.narrators)],
    [0.6, [...names(book.tags), ...names(book.collections)]],
  ] as const
  let score = 0
  for (const term of terms) {
    const best = Math.max(
      ...places.map(([weight, words]) => weight * fits(term, words)),
    )
    if (best === 0) return 0
    score += best
  }
  return score
}

const GROUPS = [
  ["author", "authors"],
  ["narrator", "narrators"],
  ["series", "series"],
  ["collection", "collections"],
  ["tag", "tags"],
] as const

/** The books that fit, the best first, and the people, series, collections and tags that do. */
export function searchLibrary<T extends Book>(
  books: readonly T[],
  query: string,
): { books: T[]; groups: FoundGroup[] } {
  const terms = wordsOf(query)
  if (terms.length === 0) return { books: [], groups: [] }
  const found = books
    .map((book) => ({ book, score: scoreOf(book, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ book }) => book)

  const groups = GROUPS.flatMap(([group, field]) => {
    const byUuid = new Map<UUID, FoundGroup>()
    for (const book of books) {
      for (const { uuid, name } of book[field]) {
        const known = byUuid.get(uuid)
        if (known) known.count += 1
        else if (terms.every((term) => fits(term, wordsIn(name)) > 0)) {
          byUuid.set(uuid, { group, uuid, name, count: 1 })
        }
      }
    }
    return [...byUuid.values()].sort((a, b) => b.count - a.count)
  })
  return { books: found, groups }
}
