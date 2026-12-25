// The books that look.sh fills the app with (see README.md): thirty of them, with covers like those
// of a real library, and one long read-aloud book to import. Everything is made at run time, on the
// Mac, and none of it is ever committed.
import { coverSvg } from "./look-covers.mjs"
import { epubFiles } from "./look-epub.mjs"
import { LAMP } from "./look-lamp.mjs"
import { BLURBS, BOOKS, TAGS } from "./look-titles.mjs"
import { bookRows, bookStats, sql } from "./made-books.mjs"

const HOUR = 3_600_000
/** The server that the books came from. Its id is far from the ones that bookRows gives out. */
const SERVER = "00000000-0000-4000-9000-000000000001"

/** The words of a cover's look: "peaks dusk Palatino" is a style, its colours and its font. */
export function lookOf(words) {
  const [look, colours, ...font] = words.split(" ")
  return { look, colours, font: font.join(" ") }
}

const list = (text) => text?.split(", ")

/** What is on the phone of one form of a book. A download that failed was the read-aloud book's. */
const stateOf = (form, here) => {
  if (here === "failed") return form === "readaloud" ? "ERROR" : "NONE"
  return form === here ? "DOWNLOADED" : "NONE"
}

/** The books as made-books.mjs takes them. */
export const LIBRARY = BOOKS.map((book, index) => {
  const [status, progress] = /^(.*?)(?: ([\d.]+))?$/.exec(book.read).slice(1)
  const forms = book.only ? [book.only] : ["readaloud", "ebook", "audiobook"]
  const turned = [...TAGS.slice(index % TAGS.length), ...TAGS]
  const [series, number] = book.series?.split(" #") ?? []
  return {
    title: book.title,
    authors: book.authors,
    status,
    ...(progress && { progress: Number(progress) }),
    subtitle: book.subtitle,
    description: BLURBS[index % BLURBS.length],
    // Now and then a server does not know when a book came out.
    published: index % 9 === 5 ? null : `${1987 + ((index * 11) % 38)}-04-01`,
    narrators: list(book.narrators),
    formats: Object.fromEntries(
      forms.map((form) => [form, stateOf(form, book.here)]),
    ),
    series: series && [[series, number ? Number(number) : null]],
    collections: list(book.in),
    tags: turned.slice(0, Number(book.tags ?? 3)),
    cover: book.cover,
  }
})

/**
 * The book server on this Mac, on which the phone is signed in, and what it answers when the app
 * asks it for its books. The app took over the same answer before, so it finds nothing to change.
 */
function serverData(uuids, address) {
  const none = ["authors", "narrators", "creators", "series"]
  const lists = [...none, "collections", "tags"].map((name) => [name, []])
  const answer = JSON.stringify(
    [...uuids.values()].map((uuid) => ({ uuid, ...Object.fromEntries(lists) })),
  )
  return {
    answer,
    lines: [
      `INSERT INTO server (uuid, name, base_url, username, last_list_books_response) VALUES (${[SERVER, "Storyteller", address, "reader", answer].map(sql).join(", ")});`,
      `UPDATE book SET server_uuid = ${sql(SERVER)};`,
    ],
  }
}

/**
 * The rows of the books, the server's answer, and the ids that pages are opened with. The covers
 * are JPEGs by then. `address` is where serve() of look-library.mjs answers for the book server.
 */
export function bookData(now, address) {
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
  const server = serverData(uuids, address)
  return {
    sql: `${[...lines, ...server.lines].join("\n")}\n`,
    answer: server.answer,
    stats: JSON.stringify(bookStats(shares, uuids)),
    ids: {
      book: uuids.get("The Salt Road"),
      bookLong: uuids.get(BOOKS.find(({ title }) => title.length > 80).title),
      bookServer: uuids.get("The Drowned Bell"),
      bookNoCover: uuids.get("No Cover at All"),
      // A page takes its colour from the cover: a nearly white one, a nearly black one, and the
      // square one of a book that is only an audiobook.
      bookLight: uuids.get("Nobody Signed This One"),
      bookDark: uuids.get("The Moth Census"),
      bookAudio: uuids.get("Tin"),
      bookFailed: uuids.get("How to Fold a Map"),
      author: of("creator", "Oskar Lind"),
      // Names that are longer than a line, one of them of an author with a single book.
      authorLong: of("creator", "Wilhelmina Featherstonehaugh-Cholmondeley"),
      seriesLong: of("series", "The Mill Town Mysteries"),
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
