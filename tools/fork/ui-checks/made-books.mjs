// The rows of a made-up library of books, as SQL for the app's own database (after its first start
// has made the tables). The picture tour (tour-books.mjs) and look.sh (look-books.mjs) use it.

/** A value as SQL text. */
export function sql(value) {
  if (value === null || value === undefined) return "NULL"
  if (typeof value === "number") return String(value)
  return `'${String(value).replaceAll("'", "''")}'`
}

/**
 * The lines of SQL for the books, oldest first, and the id of each title. A book has `title`,
 * `authors`, `status`, `formats` (each form's download state) and, if it likes, `subtitle`,
 * `description`, `published`, `narrators`, `series`, `tags`, `collections` and `progress`.
 * `coversOf(book, uuid, index)` makes its covers and returns their paths as `{ e, a }`,
 * `addedAt(index)` says when it was added and `readAt(book)` when it was last read, in milliseconds.
 * The ids are the same in every run.
 */
export function bookRows(books, { coversOf, addedAt, readAt }) {
  let ids = 0
  const id = () => {
    ids += 1
    return `00000000-0000-4000-8000-${String(ids).padStart(12, "0")}`
  }
  const lines = ["PRAGMA foreign_keys = ON;", "BEGIN;"]
  const known = new Map()
  /** The id of a creator, series, tag or collection, which gets its row when it is first named. */
  const row = (table, name) => {
    const key = `${table} ${name}`
    if (known.has(key)) return known.get(key)
    const uuid = id()
    known.set(key, uuid)
    lines.push(
      table === "creator"
        ? `INSERT INTO creator (uuid, name, file_as) VALUES (${sql(uuid)}, ${sql(name)}, ${sql(name)});`
        : `INSERT INTO ${table} (uuid, name) VALUES (${sql(uuid)}, ${sql(name)});`,
    )
    return uuid
  }
  const uuids = new Map()
  books.forEach((book, index) => {
    const uuid = id()
    uuids.set(book.title, uuid)
    const covers = coversOf(book, uuid, index)
    lines.push(
      `INSERT INTO book (uuid, title, subtitle, description, language, publication_date, ebook_cover_url, audiobook_cover_url, created_at) VALUES (${[
        uuid,
        book.title,
        book.subtitle,
        book.description,
        "en",
        book.published,
        covers.e,
        covers.a,
        new Date(addedAt(index)).toISOString(),
      ]
        .map(sql)
        .join(", ")});`,
      `INSERT INTO book_to_status (uuid, book_uuid, status_uuid) SELECT ${sql(id())}, ${sql(uuid)}, uuid FROM status WHERE name = ${sql(book.status)};`,
    )
    for (const [format, status] of Object.entries(book.formats)) {
      const progress = status === "DOWNLOADED" ? 100 : 0
      lines.push(
        format === "readaloud"
          ? `INSERT INTO readaloud (uuid, book_uuid, download_status, download_progress, status) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(status)}, ${progress}, 'ALIGNED');`
          : `INSERT INTO ${format} (uuid, book_uuid, download_status, download_progress) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(status)}, ${progress});`,
      )
    }
    for (const [role, names] of [
      ["aut", book.authors],
      ["nrt", book.narrators ?? []],
    ]) {
      for (const name of names) {
        lines.push(
          `INSERT INTO book_to_creator (uuid, book_uuid, creator_uuid, role) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(row("creator", name))}, ${sql(role)});`,
        )
      }
    }
    for (const [name, position] of book.series ?? []) {
      lines.push(
        `INSERT INTO book_to_series (uuid, book_uuid, series_uuid, position, featured) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(row("series", name))}, ${sql(position)}, 'true');`,
      )
    }
    for (const name of book.tags ?? []) {
      lines.push(
        `INSERT INTO book_to_tag (uuid, book_uuid, tag_uuid) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(row("tag", name))});`,
      )
    }
    for (const name of book.collections ?? []) {
      lines.push(
        `INSERT INTO book_to_collection (uuid, book_uuid, collection_uuid) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(row("collection", name))});`,
      )
    }
    if (book.progress !== undefined) {
      const locator = {
        href: "text/ch1.xhtml",
        type: "application/xhtml+xml",
        locations: { progression: 0.5, totalProgression: book.progress },
      }
      lines.push(
        `INSERT INTO position (uuid, book_uuid, locator, timestamp) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(JSON.stringify(locator))}, ${readAt(book)});`,
      )
    }
  })
  lines.push("COMMIT;")
  return { lines, uuids, named: known }
}

/** The time listened to books, as BookListening.swift keeps it: by local day and by book. */
export function bookStats(shares, uuids) {
  const days = {}
  for (let ago = 0; ago < 40; ago += 1) {
    const minutes = (ago * 37) % 64
    if (ago % 5 === 3) continue
    const day = new Date()
    day.setDate(day.getDate() - ago)
    const parts = [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    days[parts.map((part) => String(part).padStart(2, "0")).join("-")] =
      minutes * 60
  }
  const listened = Object.values(days).reduce(
    (sum, seconds) => sum + seconds,
    0,
  )
  return {
    stats: { listened, savedBySpeed: listened * 0.2, days },
    // One book is not in the library any more.
    books: Object.fromEntries(
      Object.entries(shares).map(([title, share]) => [
        uuids.get(title) ?? "gone",
        listened * share,
      ]),
    ),
  }
}
