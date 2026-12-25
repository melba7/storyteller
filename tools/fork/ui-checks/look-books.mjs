// The books that look.sh fills the app with (see README.md): thirty of them, with covers like those
// of a real library, and one long read-aloud book to import. Everything is made at run time, on the
// Mac, and none of it is ever committed.
import { coverSvg } from "./look-covers.mjs"
import { epubFiles, LAMP } from "./look-epub.mjs"
import { BLURBS, BOOKS, TAGS } from "./look-titles.mjs"
import { bookRows, bookStats } from "./made-books.mjs"

const HOUR = 3_600_000

/** The words of a cover's look: "peaks dusk Palatino" is a style, its colours and its font. */
export function lookOf(words) {
  const [look, colours, ...font] = words.split(" ")
  return { look, colours, font: font.join(" ") }
}

/** The books as made-books.mjs takes them. */
export const LIBRARY = BOOKS.map(
  ([title, authors, read, here, cover, more], index) => {
    const [status, progress] = /^(.*?)(?: ([\d.]+))?$/.exec(read).slice(1)
    const forms = more.only ? [more.only] : ["readaloud", "ebook", "audiobook"]
    const turned = [...TAGS.slice(index % TAGS.length), ...TAGS]
    return {
      title,
      authors,
      status,
      ...(progress && { progress: Number(progress) }),
      subtitle: more.subtitle,
      description: BLURBS[index % BLURBS.length],
      narrators: more.narrators,
      formats: Object.fromEntries(
        forms.map((form) => [form, form === here ? "DOWNLOADED" : "NONE"]),
      ),
      series: more.series && [more.series],
      collections: more.in,
      tags: turned.slice(0, more.tags ?? 3),
      cover,
    }
  },
)

/** The rows of the books, and the ids that pages are opened with. The covers are JPEGs by then. */
export function bookData(now) {
  const age = (title) =>
    LIBRARY.length - LIBRARY.findIndex((book) => book.title === title)
  const { lines, uuids, named } = bookRows(LIBRARY, {
    coversOf: ({ cover }, uuid) =>
      cover
        ? { e: `books/covers/${uuid}.jpg`, a: `books/audiocovers/${uuid}.jpg` }
        : { e: null, a: null },
    addedAt: (index) => now - (LIBRARY.length - index) * 26 * HOUR,
    // The last of the books is the one read last, some hours ago.
    readAt: ({ title }) => now - age(title) * 9 * HOUR,
  })
  const shares = {
    "The Salt Road": 0.38,
    Tin: 0.21,
    "Letters to a Quiet House": 0.16,
    "Sixteen Kinds of Rain": 0.12,
    "The Allotment Wars": 0.08,
    Gone: 0.05,
  }
  const of = (table, name) => named.get(`${table} ${name}`)
  return {
    sql: `${lines.join("\n")}\n`,
    stats: JSON.stringify(bookStats(shares, uuids)),
    ids: {
      book: uuids.get("The Salt Road"),
      bookLong: uuids.get(BOOKS.find(([title]) => title.length > 80)[0]),
      bookServer: uuids.get("The Drowned Bell"),
      bookNoCover: uuids.get("No Cover at All"),
      author: of("creator", "Oskar Lind"),
      narrator: of("creator", "Theo Grant"),
      series: of("series", "The River Books"),
      collection: of("collection", "Favourites"),
      tag: of("tag", "Sea stories"),
    },
  }
}

/** The covers as SVG and the files of the book to import, by their path. They never change. */
export function bookMedia() {
  const files = {}
  bookRows(LIBRARY, {
    coversOf: ({ title, authors, cover }, uuid) => {
      if (!cover) return {}
      const given = {
        title,
        by: authors.join(" and "),
        line: "A novel",
        ...lookOf(cover),
      }
      files[`books/covers/${uuid}.svg`] = coverSvg({
        ...given,
        width: 800,
        height: 1200,
      })
      files[`books/audiocovers/${uuid}.svg`] = coverSvg({
        ...given,
        width: 1000,
        height: 1000,
      })
      return {}
    },
    addedAt: () => 0,
    readAt: () => 0,
  })
  for (const [path, content] of Object.entries(epubFiles()))
    files[`epub/${path}`] = content
  files["epub/OEBPS/images/cover.svg"] = coverSvg({
    title: LAMP,
    by: "Ada Winterbourne",
    ...lookOf("water night Baskerville"),
    width: 800,
    height: 1200,
  })
  return files
}
