// The read-aloud book of look.sh (see README.md): twenty-two chapters with a voice's worth of sound,
// so that the reader, the player and the contents look as they do in a real book. The tour's own
// book is three short pages. The words were written for this file.
import { chance, xml } from "./look-draw.mjs"

export const LAMP = "The Lamp at Gull Point"
/** How long one chapter's sound is, in seconds. look.sh makes one silent sound for all of them. */
export const CHAPTER_SECONDS = 1483

const CHAPTERS = [
  "The Light",
  "Ice",
  "The Letter",
  "Forty-One Steps",
  "What Peder Saw",
  "The Woman from the Ridge",
  "A Night Without It",
  "Tins",
  "The Second Mooring Post",
  "Oil and Wicks",
  "Everyone at the Hall",
  "The Map of the Point",
  "Nine Years",
  "Low Water",
  "The Supply Boat",
  "Somebody Answered",
  "The Argument About the Bell",
  "Thaw",
  "What Was Under It",
  "The Keeper Before Her",
  "Four O'Clock",
  "The Lamp, Again",
]

// The page the reader opens on is read as a whole, so it hangs together.
const OPENING = [
  "The letter came on foot, over the ridge, in the pocket of a woman nobody knew.",
  "She had walked from the railway, which was two days, and she had done it in town shoes.",
  "Ada gave her the chair by the stove and the last of the good coffee, and asked nothing at all, because people who have walked that far will tell you when they are ready.",
  "“It is for the keeper of the light,” the woman said, and held it out.",
  "“That is a title,” said Ada. “It is not a name.”",
  "“It is what they told me to say.”",
  "The envelope had been opened once and closed again with a different glue.",
  "Inside was a single sheet, folded in three, in a hand that leaned backwards as if it were walking into the wind.",
  "It asked her to put the lamp out for one night.",
  "It named the night, which was Thursday, and the hour, which was four in the morning, when the tide would be lowest and the fishermen would still be asleep.",
  "It did not say why.",
  "It was signed by somebody who had been dead for nine years.",
  "Ada read it twice, first quickly and then as you read a chart, looking for the depth of the water.",
  "Then she folded it along its old creases, put it under the lid of the tea tin, and went up to count the stairs.",
]

const STOCK = [
  "The harbour lay so still that the boats seemed to have been painted there.",
  "Nobody said anything about the ice, which was how she knew they had all seen it.",
  "She counted out loud, as her mother had, and never once came to the same number.",
  "There were ninety tins, and then there were eighty-eight.",
  "Old Peder walked out ten paces, stopped, and came back without turning round.",
  "The wind pushed at the glass like a hand that wanted to be let in.",
  "“It has never done this in my time,” he said, “and my time has been long.”",
  "Somebody had left a light on in the hall, and somebody else had gone to turn it off.",
  "At the top of the stairs the brass was warm, although the fire below it had been out since noon.",
  "She wrote it down in pencil, so that she could change her mind.",
  "You could hear the sea talking to itself under the floor of the boathouse.",
  "The children had written their names on the ice with sticks, and by evening the names had moved.",
  "It was the kind of cold that makes a sound.",
  "Marit from the post office brought bread, and news, and stayed until both were finished.",
  "“If the boat were coming, it would have come,” said the harbour master, who had said the same on Tuesday.",
  "Ada thought about the woman's shoes, drying by the stove, one of them already too small.",
  "Far out, where there was nothing on the chart, something answered.",
  "They had argued about the bell for so long that nobody remembered who had wanted it rung.",
  "The goat, who had opinions about most things, had none about this.",
  "He put his cap on the table, which in that house meant that he was going to tell the truth.",
  "In the morning the tracks went out from the slipway and did not come back.",
  "She had been given the light, the oil, eleven spare wicks, and no instructions.",
  "It is hard to be afraid of a place where you know which stair creaks.",
  "The map showed the point as it had been before the storm, with a road that was now under four feet of water.",
  "“You could write back,” said Marit, and then heard what she had said.",
  "By four the sky over the water had gone the colour of slate.",
  "There is a silence that comes when an engine stops, and this was that silence, without the engine.",
  "They stood in the doorway and let the warm air out, which is a thing you only do for good news or for bad.",
  "Someone laughed, and it went across the ice and came back sounding like someone else.",
  "She trimmed the wick by feel, with her eyes on the dark.",
]

const page = (title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><title>${xml(title)}</title></head>
<body>${body}</body>
</html>
`

/** The sentences of a chapter, in paragraphs. */
function paragraphs(index) {
  const next = chance(`chapter ${index}`)
  const made =
    index === 2
      ? [
          OPENING.slice(0, 3),
          OPENING.slice(3, 6),
          OPENING.slice(6, 9),
          OPENING.slice(9, 12),
          OPENING.slice(12),
        ]
      : []
  for (let n = 0; n < 18; n += 1) {
    const left = [...STOCK]
    made.push(
      Array.from(
        { length: 2 + Math.floor(next() * 4) },
        () => left.splice(Math.floor(next() * left.length), 1)[0],
      ),
    )
  }
  return made
}

const clock = (seconds) => {
  const two = (n) => String(Math.floor(n)).padStart(2, "0")
  return `${Math.floor(seconds / 3600)}:${two((seconds / 60) % 60)}:${two(seconds % 60)}.000`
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
    const body = paragraphs(index)
      .map(
        (made) =>
          `<p>${made.map((text) => `<span id="${name}-s${(count += 1)}">${xml(text)}</span>`).join(" ")}</p>`,
      )
      .join("\n")
    const long = CHAPTER_SECONDS / count
    files[`OEBPS/text/${name}.xhtml`] = page(
      title,
      `<h1>${xml(title)}</h1>\n${body}`,
    )
    files[`OEBPS/smil/${name}.smil`] = `<?xml version="1.0" encoding="UTF-8"?>
<smil xmlns="http://www.w3.org/ns/SMIL" xmlns:epub="http://www.idpf.org/2007/ops" version="3.0">
<body><seq id="seq" epub:textref="../text/${name}.xhtml" epub:type="chapter">
${Array.from({ length: count }, (_, n) => `<par id="par${n + 1}"><text src="../text/${name}.xhtml#${name}-s${n + 1}"/><audio src="../audio/${name}.m4a" clipBegin="${(n * long).toFixed(3)}s" clipEnd="${((n + 1) * long).toFixed(3)}s"/></par>`).join("\n")}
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
 * Where the listener is in it, and what they marked: rows for when the app has taken the book in.
 * `pages` are the addresses that the app gave to the chapters.
 */
export function readingRows(book, pages, now) {
  const place = (chapter, progression, highlight, sentence) => ({
    href: pages[chapter - 1],
    type: "application/xhtml+xml",
    title: CHAPTERS[chapter - 1],
    locations: {
      ...(sentence && { fragments: [`ch${chapter}-s${sentence}`] }),
      progression,
      totalProgression: (chapter - 1 + progression) / CHAPTERS.length,
    },
    ...(highlight && { text: { highlight } }),
  })
  const quoted = (locator) =>
    `'${JSON.stringify(locator).replaceAll("'", "''")}'`
  const marks = [
    [1, 0.2],
    [3, 0],
    [3, 0.12],
    [7, 0.55],
    [9, 0.31],
    [12, 0.8],
  ]
  const lit = [
    [1, 0.1, "It was the kind of cold that makes a sound.", "yellow"],
    [
      2,
      0.4,
      "There were ninety tins, and then there were eighty-eight.",
      "green",
    ],
    [3, 0.02, OPENING[2], "blue"],
    [3, 0.1, "It asked her to put the lamp out for one night.", "red"],
    [
      8,
      0.6,
      "He put his cap on the table, which in that house meant that he was going to tell the truth.",
      "yellow",
    ],
    [
      11,
      0.3,
      "“You could write back,” said Marit, and then heard what she had said.",
      "magenta",
    ],
  ]
  return [
    `DELETE FROM position WHERE book_uuid = '${book}';`,
    `INSERT INTO position (uuid, book_uuid, locator, timestamp) VALUES ('look-place', '${book}', ${quoted(place(3, 0.06, null, 5))}, ${now});`,
    ...marks.map(
      ([chapter, at], n) =>
        `INSERT INTO bookmark (uuid, book_uuid, locator) VALUES ('look-mark-${n}', '${book}', ${quoted(place(chapter, at))});`,
    ),
    ...lit.map(
      ([chapter, at, words, colour], n) =>
        `INSERT INTO highlight (uuid, book_uuid, color, locator) VALUES ('look-light-${n}', '${book}', '${colour}', ${quoted(place(chapter, at, words))});`,
    ),
  ]
}
