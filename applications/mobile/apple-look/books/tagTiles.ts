// LOFI-FORK: the library's tags as coloured tiles in Books' Search (see docs/POLISH-DESIGN.md,
// FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type SFSymbol } from "sf-symbols-typescript"

import { type BookWithRelations } from "@/database/books"
import { type UUID } from "@/uuid"

/** With fewer tags the page would be a gap with a few tiles in it. */
const LEAST = 4
const MOST = 16

export interface TagTile {
  uuid: UUID
  name: string
  count: number
  /** The id of the podcast category whose colour it has (modules/podcasts/categoryColors.ts). */
  color: string
  /** The name of Apple's symbol for it, where the word is a known one. */
  symbol?: SFSymbol
}

/**
 * What a word in a tag stands for: Apple's symbol, and the colour of the podcast category that is
 * nearest to it. The first one that fits counts, so "Science fiction" is not science.
 */
const KNOWN: readonly (readonly [RegExp, SFSymbol, string])[] = [
  [/science fiction|sci-?fi|space|speculative/, "moon.stars.fill", "1318"],
  [/litrpg|gamelit|gaming|\bgames?\b/, "gamecontroller.fill", "1533"],
  [/fantas|magic|myth|fairy|dragon|witch/, "wand.and.stars", "1483"],
  [/myster|crime|detective|thriller|suspense|noir/, "magnifyingglass", "1488"],
  [/horror|gothic|ghost|haunt/, "moon.fill", "1309"],
  [/slow burn/, "flame.fill", "1487"],
  [/epic|sword|knight/, "shield.fill", "1511"],
  [/action/, "bolt.fill", "1324"],
  [/dystop|urban|\bcity/, "building.2.fill", "1511"],
  [/school|academ|learn/, "graduationcap.fill", "1304"],
  [/famil|home/, "house.fill", "1303"],
  [/child|kids|young adult|\bya\b/, "teddybear.fill", "1305"],
  [/romance|romantic|love/, "heart.fill", "1310"],
  [/favou?rite|best|award/, "star.fill", "1303"],
  [/biograph|memoir/, "person.fill", "1324"],
  [/histor/, "scroll.fill", "1487"],
  [/classic/, "building.columns.fill", "1511"],
  [/poe[mt]/, "quote.opening", "1301"],
  [/\bsea\b|ocean|sail|water/, "water.waves", "1314"],
  [/winter|snow|christmas/, "snowflake", "1489"],
  [/travel|adventure|journey/, "map.fill", "1304"],
  [/nature|garden|animal|climate/, "leaf.fill", "1533"],
  [/humou?r|comed|funny|satire/, "theatermasks.fill", "1303"],
  [/business|econom|money|finance/, "briefcase.fill", "1321"],
  [/tech|comput|program/, "cpu.fill", "1318"],
  [/psycholog|self.?help|mind/, "brain.head.profile", "1512"],
  [/cook|food|recipe/, "fork.knife", "1324"],
  [/music/, "music.note", "1310"],
  [/\bart\b|design|photo/, "paintpalette.fill", "1301"],
  [/\bwar\b|militar/, "shield.fill", "1511"],
  [/sport|running|cycling/, "figure.run", "1545"],
  [/science|physic|biolog|\bmath/, "atom", "1533"],
  [/read ?aloud|audio|narrat/, "waveform", "1304"],
  [/club|friends/, "person.2.fill", "1321"],
  [/short|anthology|series/, "books.vertical.fill", "1502"],
  [/politic|society|econom/, "building.columns.fill", "1511"],
  [/fiction|novel|literar|book/, "book.fill", "1483"],
]

/** The colours, in an order in which neighbours do not look alike. */
const COLORS = [
  "1483",
  "1489",
  "1303",
  "1304",
  "1305",
  "1502",
  "1318",
  "1487",
  "1314",
  "1310",
  "1533",
  "1321",
  "1324",
  "1301",
  "1545",
  "1512",
  "1511",
  "1488",
  "1309",
]

/** A number that is always the same for the same word. */
const numberOf = (word: string) =>
  [...word].reduce(
    (sum, letter) => (sum * 31 + letter.codePointAt(0)!) >>> 0,
    7,
  )

/**
 * The tags with the most books, at most sixteen of them, or none where there are too few. A tag
 * keeps its colour: the one of what it stands for, else one that goes by its name. No colour comes
 * twice while there are others.
 */
export function tagTiles(
  books: readonly Pick<BookWithRelations, "tags">[],
): TagTile[] {
  const byUuid = new Map<UUID, { uuid: UUID; name: string; count: number }>()
  for (const { tags } of books) {
    for (const { uuid, name } of tags) {
      const known = byUuid.get(uuid)
      if (known) known.count += 1
      else byUuid.set(uuid, { uuid, name, count: 1 })
    }
  }
  if (byUuid.size < LEAST) return []
  const taken = new Set<string>()
  return [...byUuid.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, MOST)
    .map((tag) => {
      const word = tag.name.toLowerCase()
      const [, symbol, wish] = KNOWN.find(([fits]) => fits.test(word)) ?? []
      const from = wish ? COLORS.indexOf(wish) : numberOf(word) % COLORS.length
      const color =
        [...COLORS.slice(from), ...COLORS.slice(0, from)].find(
          (id) => !taken.has(id),
        ) ?? COLORS[from]!
      taken.add(color)
      return { ...tag, color, ...(symbol ? { symbol } : {}) }
    })
}
