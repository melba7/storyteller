// Tests for the made-up library of look.sh (see README.md): it is as large and as mixed as a
// listener's own, everything in it hangs together, and the same names come out in every run.
// Run: node --test 'tools/fork/ui-checks/*.test.mjs'
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { test } from "node:test"

import { bookData, bookMedia, LIBRARY } from "./look-books.mjs"
import { chartRows } from "./look-charts.mjs"
import {
  CHAPTER_SECONDS,
  epubFiles,
  readingRows,
  soundNames,
} from "./look-epub.mjs"
import { DOWNLOADED, idOf } from "./look-kept.mjs"
import { CHAPTERS, paragraphs } from "./look-lamp.mjs"
import { showData, showMedia } from "./look-shows.mjs"
import { BOOKS, CHART_SHOWS, SHOWS } from "./look-titles.mjs"

const NOW = Date.UTC(2026, 11, 25, 12)
const BASE = "http://127.0.0.1:8410"
const SOUND = "ab".repeat(32)
const shows = showData({ base: BASE, now: NOW, colours: {}, sound: SOUND })

/** Runs the rows on tables that have only the columns they name, for a look at what is in them. */
function filled(sql, more = "") {
  const db = new DatabaseSync(":memory:")
  const columns = new Map()
  for (const [, table, names] of sql.matchAll(
    /INSERT(?: OR REPLACE)? INTO (\w+) \(([^)]+)\)/g,
  )) {
    const known = columns.get(table) ?? new Set()
    for (const name of names.split(", ")) known.add(name)
    columns.set(table, known)
  }
  for (const [table, names] of columns)
    db.exec(`CREATE TABLE ${table} (${[...names].join(", ")})`)
  db.exec(more + sql)
  return (question) =>
    db
      .prepare(question)
      .all()
      .map((row) => Object.values(row))
}

test("the library is as large and as mixed as a real one", () => {
  assert.ok(LIBRARY.length >= 24, `${LIBRARY.length} books`)
  assert.ok(SHOWS.length >= 16, `${SHOWS.length} shows`)
  const states = new Set(LIBRARY.map(({ status }) => status))
  assert.deepEqual([...states].sort(), ["Read", "Reading", "To read"])
  assert.ok(BOOKS.some(({ title }) => title.length > 80))
  assert.ok(BOOKS.some(({ title }) => title.length < 5))
  assert.ok(BOOKS.some(({ cover }) => !cover))
  assert.ok(BOOKS.some(({ authors }) => authors.length === 0))
  assert.ok(SHOWS.some(({ title }) => title.length > 80))
  for (const names of [
    BOOKS.map(({ title }) => title),
    [...SHOWS, ...CHART_SHOWS].map(({ title }) => title),
  ])
    assert.equal(new Set(names).size, names.length, "two have the same name")
})

test("every cover is its own picture, light ones and dark ones", () => {
  const covers = Object.entries({ ...bookMedia(), ...showMedia() }).filter(
    ([path]) => path.endsWith(".svg"),
  )
  // A book has two, one upright and one square, and the read-aloud book brings its own.
  const books = BOOKS.filter(({ cover }) => cover).length * 2 + 1
  assert.equal(covers.length, books + SHOWS.length + CHART_SHOWS.length)
  assert.equal(new Set(covers.map(([, svg]) => svg)).size, covers.length)
  const looks = new Set(
    [...BOOKS, ...SHOWS].flatMap(({ cover }) => cover.split(" ").slice(0, 1)),
  )
  assert.ok(looks.size > 10, `${looks.size} kinds of cover`)
})

test("the books' rows can be read, and the pages' ids are among them", () => {
  const books = bookData(NOW, BASE)
  const ask = filled(
    books.sql,
    `CREATE TABLE status (uuid, name);
INSERT INTO status VALUES (1, 'To read'), (2, 'Reading'), (3, 'Read');
ALTER TABLE book ADD COLUMN server_uuid;\n`,
  )
  assert.deepEqual(ask("SELECT count(*) FROM book"), [[LIBRARY.length]])
  assert.deepEqual(ask("SELECT count(*) FROM book_to_status"), [
    [LIBRARY.length],
  ])
  const ids = Object.entries(books.ids)
  const ofBooks = ids.filter(([key]) => key.startsWith("book"))
  assert.ok(ofBooks.length > 3)
  for (const [key, id] of ofBooks)
    assert.equal(
      ask(`SELECT title FROM book WHERE uuid = '${id}'`).length,
      1,
      key,
    )
  for (const [key, id] of ids.filter((pair) => !ofBooks.includes(pair))) {
    const group = key.replace("Long", "")
    const table = ["author", "narrator"].includes(group) ? "creator" : group
    const column = `${table}_uuid`
    const found = ask(
      `SELECT count(*) FROM book_to_${table} WHERE ${column} = '${id}'`,
    )
    // Only the author with the long name has a single book: a page can look like that, too.
    const least = key === "authorLong" ? 1 : 2
    assert.ok(found[0][0] >= least, `${key}: a page with one book says little`)
  }
})

test("each show has its episodes, newest first: new, begun and played", () => {
  const ask = filled(shows.sql)
  for (const { file, count, title } of SHOWS) {
    const all = ask(
      `SELECT id, published_at, guid FROM episodes WHERE show_id = 'look-${file}' ORDER BY published_at DESC`,
    )
    assert.equal(all.length, count, title)
    assert.equal(all[0][0], idOf(`${file} 0`))
    assert.ok(all[0][1] < NOW, `${title} is not from tomorrow`)
    // The app reads the same episodes from the feed, and must find nothing new in it.
    const items = shows.feeds[`${file}.xml`].match(/<guid [^>]*>[^<]+/g)
    assert.deepEqual(
      items.map((item) => item.split(">")[1]),
      all.map(([, , guid]) => guid),
    )
  }
  const count = (where) =>
    ask(`SELECT count(*) FROM episodes WHERE ${where}`)[0][0]
  assert.ok(count("played = 1") > 500)
  assert.ok(count("played = 0 AND position_seconds = 0") > 40)
  assert.ok(count("played = 0 AND position_seconds > 0") >= 8)
  assert.ok(count("starred_at IS NOT NULL") >= 8)
})

test("a feed that is read again takes no chapters and no transcript from an episode", () => {
  const ask = filled(shows.sql)
  const linked = ask(
    "SELECT guid, transcript_url, chapters_url FROM episodes WHERE transcript_url IS NOT NULL OR chapters_url IS NOT NULL",
  )
  const items = Object.values(shows.feeds).flatMap((feed) =>
    String(feed).split("<item>").slice(1),
  )
  const address = (item, tag) =>
    new RegExp(`<podcast:${tag} url="([^"]+)"`).exec(item)?.[1]
  assert.deepEqual(
    items
      .filter((item) => item.includes("<podcast:"))
      .map((item) => [
        />([^<]+)<\/guid>/.exec(item)[1],
        address(item, "transcript"),
        address(item, "chapters"),
      ]),
    linked,
  )
  assert.equal(linked.length, 1)
})

test("notes are kept as the app's feed reader keeps them, without tags", () => {
  const ask = filled(shows.sql)
  const notes = ask("SELECT DISTINCT notes FROM episodes").flat()
  assert.ok(notes.length > 20, `${notes.length} different notes`)
  assert.deepEqual(
    notes.filter((text) => /<|&\w+;|\n{3}/.test(text)),
    [],
  )
  // A link stands as its words with its address, and a list has a line for each thing in it.
  assert.ok(notes.some((text) => /\[[^\]]+\]\(https:[^)]+\)/.test(text)))
  assert.ok(notes.some((text) => /\n02:10 [^\n]+\n17:45 /.test(text)))
  assert.match(shows.feeds["harbour.xml"], /&lt;p&gt;/)
})

test("lists, marks and files name only episodes that are there", () => {
  const ask = filled(shows.sql)
  const known = new Set(ask("SELECT id FROM episodes").map(([id]) => id))
  const named = {
    playlists: ask("SELECT episode_id FROM playlist_items").flat(),
    bookmarks: ask("SELECT episode_id FROM bookmarks").flat(),
    downloads: DOWNLOADED.map(idOf),
    pages: [shows.ids.episode, shows.ids.episodeNew],
    files: Object.keys(shows.files)
      .filter((path) => path.includes("/"))
      .map((path) => path.split("/")[0])
      .filter((folder) => folder.startsWith("look-")),
  }
  for (const [what, ids] of Object.entries(named)) {
    assert.ok(ids.length > 0, what)
    for (const id of ids) assert.ok(known.has(id), `${what}: ${id}`)
  }
  const lists = ask("SELECT id FROM playlists").flat()
  assert.ok(lists.includes(shows.ids.playlistOwn))
  assert.ok(ask("SELECT count(*) FROM playlist_items")[0][0] > 12)
})

test("the charts answer for every category, so that the app asks nobody", () => {
  const ask = filled(chartRows(BASE, NOW).join("\n"))
  const charts = ask("SELECT key, value FROM cache WHERE key LIKE 'chart:%'")
  assert.ok(charts.length > 19)
  for (const [key, value] of charts) {
    assert.doesNotMatch(value, /https?:\/\/(?!127\.0\.0\.1)/, key)
    assert.ok(JSON.parse(value).length >= 24, key)
  }
})

test("in the read-aloud book every sound points at a sentence", () => {
  const files = epubFiles()
  assert.equal(soundNames().length, CHAPTERS.length)
  CHAPTERS.forEach((title, n) => {
    const page = files[`OEBPS/text/ch${n + 1}.xhtml`]
    const sounds = files[`OEBPS/smil/ch${n + 1}.smil`]
    const spoken = [...sounds.matchAll(/xhtml#([\w-]+)"/g)].map(([, id]) => id)
    const written = [...page.matchAll(/<span id="([\w-]+)"/g)].map(
      ([, id]) => id,
    )
    assert.ok(written.length > 20, title)
    assert.deepEqual(spoken, written, title)
  })
})

/** The places of the read-aloud book that go into this table of the app. */
const placesIn = (table) =>
  readingRows(
    "book",
    CHAPTERS.map((_, n) => `p${n}`),
    NOW,
  )
    .filter((row) => row.includes(`INTO ${table} `))
    .map((row) => JSON.parse(/'(\{.*\})'/s.exec(row)[1].replaceAll("''", "'")))

test("a highlight on the page in the pictures is found by its words", () => {
  const text = paragraphs(3).flat()
  const lit = placesIn("highlight").filter(({ href }) => href === "p2")
  assert.equal(lit.length, 2)
  for (const { text: marked } of lit) {
    assert.equal(text.filter((line) => line === marked.highlight).length, 1)
    // The reader stands on the chapter's first page.
    assert.ok(text.indexOf(marked.highlight) < 8, marked.highlight)
  }
})

test("the reader is at the start of a chapter, and the players are not at 0:00", () => {
  const [place] = placesIn("position")
  assert.equal(place.locations.progression, 0)
  const [fragment] = place.locations.fragments
  const chapter = Number(/^ch(\d+)-s1$/.exec(fragment)[1])
  const smil = epubFiles()[`OEBPS/smil/ch${chapter}.smil`]
  const clip = /#([\w-]+)".* clipBegin="([\d.]+)s" clipEnd="([\d.]+)s"/g
  const clips = [...smil.matchAll(clip)].map(([, id, from, to]) => ({
    id,
    from: Number(from),
    to: Number(to),
  }))
  assert.equal(clips[0].id, fragment)
  assert.ok(clips[0].from > 60, `${clips[0].from} seconds`)
  // The app adds up the chapter's length from these.
  const long = clips.reduce((sum, { from, to }) => sum + to - from, 0)
  assert.ok(Math.abs(long - CHAPTER_SECONDS) < 0.1, `${long} seconds`)
})

test("two runs make the same library", () => {
  const again = showData({ base: BASE, now: NOW, colours: {}, sound: SOUND })
  assert.equal(again.sql, shows.sql)
  assert.deepEqual(again.ids, shows.ids)
  assert.deepEqual(showMedia(), showMedia())
  assert.equal(bookData(NOW, BASE).sql, bookData(NOW, BASE).sql)
})
