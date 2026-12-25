// The read-aloud book of look.sh (see README.md): twenty-two chapters with a voice's worth of sound,
// so that the reader, the player and the contents look as they do in a real book. The tour's own
// book is three short pages. look-lamp.mjs has the words.
import { xml } from "./look-draw.mjs"
import { CHAPTERS, LAMP, paragraphs } from "./look-lamp.mjs"

/**
 * How long one chapter's sound is, in seconds. look.sh makes one silent sound for all of them. The
 * half second keeps the app's sum of its parts from showing as 24:42.
 */
export const CHAPTER_SECONDS = 1483.5
/**
 * Where its first sentence is heard. The reader always comes back to a chapter's first page when the
 * phone is folded, and the players should not stand at 0:00 then. What comes before belongs to the
 * stars at the chapter's end, because the app adds up a chapter's length from the sounds it names.
 */
const BEGINS = 402

const page = (title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><title>${xml(title)}</title></head>
<body>${body}</body>
</html>
`

const clock = (seconds) => {
  const two = (n) => String(Math.floor(n)).padStart(2, "0")
  return `${Math.floor(seconds / 3600)}:${two((seconds / 60) % 60)}:${two(seconds % 60)}.000`
}

/** The one footnote, on the third chapter's third page. A finger opens it (reader-places.mjs). */
const NOTE = {
  after: "a small sound like somebody turning pages.",
  link: '<sup><a epub:type="noteref" href="#note">1</a></sup>',
  aside:
    '<aside epub:type="footnote" id="note" hidden="hidden"><p>Gull Point was one of the last lights to be kept by hand. The wick was trimmed every four hours, and the keeper wrote the time of it in a book that nobody ever asked to see.</p></aside>',
}

/** The book's files by their path in the EPUB, but for its cover and the sound of its chapters. */
export function epubFiles() {
  const files = {
    mimetype: "application/epub+zip",
    "META-INF/container.xml": `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>
`,
  }
  const names = CHAPTERS.map((_, index) => `ch${index + 1}`)
  CHAPTERS.forEach((title, index) => {
    const name = names[index]
    let count = 0
    const body = paragraphs(index + 1)
      .map(
        (made) =>
          `<p>${made.map((text) => `<span id="${name}-s${(count += 1)}">${xml(text)}</span>${text.endsWith(NOTE.after) ? NOTE.link : ""}`).join(" ")}</p>`,
      )
      .join("\n")
    const long = (CHAPTER_SECONDS - BEGINS) / count
    const sound = (id, from, to) =>
      `<par id="${id}-par"><text src="../text/${name}.xhtml#${id}"/><audio src="../audio/${name}.m4a" clipBegin="${from.toFixed(3)}s" clipEnd="${to.toFixed(3)}s"/></par>`
    files[`OEBPS/text/${name}.xhtml`] = page(
      title,
      `<h1>${xml(title)}</h1>\n${body}\n<p><span id="${name}-end">* * *</span></p>${body.includes(NOTE.link) ? NOTE.aside : ""}`,
    )
    files[`OEBPS/smil/${name}.smil`] = `<?xml version="1.0" encoding="UTF-8"?>
<smil xmlns="http://www.w3.org/ns/SMIL" xmlns:epub="http://www.idpf.org/2007/ops" version="3.0">
<body><seq id="seq" epub:textref="../text/${name}.xhtml" epub:type="chapter">
${Array.from({ length: count }, (_, n) => sound(`${name}-s${n + 1}`, BEGINS + n * long, BEGINS + (n + 1) * long)).join("\n")}
${sound(`${name}-end`, 0, BEGINS)}
</seq></body>
</smil>
`
  })
  files["OEBPS/nav.xhtml"] = page(
    "Contents",
    `<nav epub:type="toc"><h1>Contents</h1><ol>
${CHAPTERS.map((title, index) => `<li><a href="text/${names[index]}.xhtml">${xml(title)}</a></li>`).join("\n")}
</ol></nav>`,
  )
  files["OEBPS/content.opf"] = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">urn:uuid:7d9f3c1e-5a40-4a53-9a0b-2f6b8d1c4e77</dc:identifier>
<dc:title>${LAMP}</dc:title>
<dc:creator id="author">Ada Winterbourne</dc:creator>
<meta refines="#author" property="role" scheme="marc:relators">aut</meta>
<dc:language>en</dc:language>
<dc:description>&lt;p&gt;The lamp at Gull Point has burned for eleven winters. Then a letter asks its keeper to put it out for one night, and it is signed by somebody who has been dead for nine years.&lt;/p&gt;</dc:description>
<dc:subject>Sea stories</dc:subject>
<meta property="dcterms:modified">2026-12-22T00:00:00Z</meta>
<meta property="media:active-class">-epub-media-overlay-active</meta>
${names.map((name) => `<meta property="media:duration" refines="#${name}-smil">${clock(CHAPTER_SECONDS)}</meta>`).join("\n")}
<meta property="media:duration">${clock(CHAPTER_SECONDS * names.length)}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="cover" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>
${names
  .map(
    (
      name,
    ) => `<item id="${name}" href="text/${name}.xhtml" media-type="application/xhtml+xml" media-overlay="${name}-smil"/>
<item id="${name}-smil" href="smil/${name}.smil" media-type="application/smil+xml"/>
<item id="${name}-audio" href="audio/${name}.m4a" media-type="audio/mp4"/>`,
  )
  .join("\n")}
</manifest>
<spine>
${names.map((name) => `<itemref idref="${name}"/>`).join("\n")}
</spine>
</package>
`
  return files
}

/** The names of the chapters' sounds, which are all the same silence. */
export const soundNames = () => CHAPTERS.map((_, index) => `ch${index + 1}.m4a`)

/**
 * Where the listener is in it, and what they marked: rows for when the app has taken the book in, and
 * for each later run, because the walk through the pages can move the place.
 * `pages` are the addresses that the app gave to the chapters. The place is the start of the third
 * chapter: only a chapter's first page looks the same whatever way the phone was folded before.
 */
export function readingRows(book, pages, now) {
  const place = (chapter, sentence, more) => {
    const before = (sentence - 1) / paragraphs(chapter).flat().length
    return `'${JSON.stringify({
      href: pages[chapter - 1],
      type: "application/xhtml+xml",
      title: CHAPTERS[chapter - 1],
      locations: {
        fragments: [`ch${chapter}-s${sentence}`],
        progression: before,
        totalProgression: (chapter - 1 + before) / CHAPTERS.length,
      },
      ...more,
    }).replaceAll("'", "''")}'`
  }
  const marks = [
    [1, 12],
    [3, 1],
    [3, 24],
    [7, 31],
    [9, 20],
    [12, 44],
  ]
  const lit = [
    [1, 7, "yellow"],
    [2, 23, "green"],
    [3, 2, "blue"],
    [3, 6, "red"],
    [8, 36, "yellow"],
    [11, 18, "magenta"],
  ]
  return [
    `DELETE FROM position WHERE book_uuid = '${book}';`,
    `INSERT INTO position (uuid, book_uuid, locator, timestamp) VALUES ('look-place', '${book}', ${place(3, 1)}, ${now});`,
    ...marks.map(
      ([chapter, sentence], n) =>
        `INSERT OR REPLACE INTO bookmark (uuid, book_uuid, locator) VALUES ('look-mark-${n}', '${book}', ${place(chapter, sentence)});`,
    ),
    ...lit.map(([chapter, sentence, colour], n) => {
      const highlight = paragraphs(chapter).flat()[sentence - 1]
      return `INSERT OR REPLACE INTO highlight (uuid, book_uuid, color, locator) VALUES ('look-light-${n}', '${book}', '${colour}', ${place(chapter, sentence, { text: { highlight } })});`
    }),
  ]
}
