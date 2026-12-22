// Makes the books the picture tour looks at (see tour.sh and README.md): the rows of a small
// library, their covers, and the files of a short read-aloud book for the import. Everything is
// made at run time, on the Mac, and none of it is ever committed.
//
//   node tour-books.mjs --out DIR
//
// DIR gets:
//   seed.sql     the rows, for the app's own database (after its first start has made the tables)
//   books/       the covers, to copy into the app's Documents folder
//   epub/        an unpacked EPUB with media overlays. tour.sh turns its WAV files into M4A and
//                packs the folder
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, exit } from "node:process"
import { deflateSync } from "node:zlib"

const outFlag = argv.indexOf("--out")
const out = outFlag === -1 ? undefined : argv[outFlag + 1]
if (!out) {
  console.error("Say where the files go: --out DIR")
  exit(2)
}

/** Writes a file and makes its folder. */
function write(path, content) {
  const file = join(out, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}

// --- Covers -------------------------------------------------------------------------------

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** A cover as a PNG: a colour that darkens downward, a light frame and two bars for a title. */
function cover(width, height, [r, g, b]) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  const frame = Math.round(width * 0.05)
  for (let y = 0; y < height; y++) {
    const shade = 1 - (y / height) * 0.55
    for (let x = 0; x < width; x++) {
      const edge = Math.min(x, y, width - 1 - x, height - 1 - y)
      const bar =
        x > width * 0.18 &&
        x < width * 0.82 &&
        ((y > height * 0.2 && y < height * 0.25) ||
          (y > height * 0.29 && y < height * 0.32))
      const light = (edge > frame && edge < frame + width * 0.012) || bar
      const at = y * (width * 3 + 1) + 1 + x * 3
      raw[at] = light ? 245 : Math.round(r * shade)
      raw[at + 1] = light ? 240 : Math.round(g * shade)
      raw[at + 2] = light ? 230 : Math.round(b * shade)
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

// --- The library --------------------------------------------------------------------------

let ids = 0
/** A made-up id that is the same in every run. */
function id() {
  ids += 1
  return `00000000-0000-4000-8000-${String(ids).padStart(12, "0")}`
}

/** A value as SQL text. */
function sql(value) {
  if (value === null || value === undefined) return "NULL"
  if (typeof value === "number") return String(value)
  return `'${String(value).replaceAll("'", "''")}'`
}

const DESCRIPTION =
  "<p>The harbour freezes in the first week of November, and nobody in <i>Gull Point</i> can say when the supply boat will come again.</p><p>Ada has kept the light for eleven winters. This is the one that will ask her to leave it.</p>"

/**
 * The seeded books, oldest first. `formats` holds each format's download state, `covers` which
 * covers exist ("e" for the ebook's, "a" for the audiobook's).
 */
const books = [
  {
    title: "Ferry to the Far Bank",
    authors: ["Ines Duarte"],
    status: "Read",
    formats: { ebook: "NONE", audiobook: "NONE" },
    covers: "ea",
    series: [["The River Books", 1]],
  },
  {
    title: "The Second Crossing",
    authors: ["Ines Duarte"],
    status: "To read",
    formats: { readaloud: "NONE", ebook: "NONE", audiobook: "NONE" },
    covers: "ea",
    series: [["The River Books", 2]],
  },
  {
    title: "A Short Winter Between",
    authors: ["Ines Duarte"],
    status: "To read",
    formats: { ebook: "NONE" },
    covers: "e",
    series: [["The River Books", 2.5]],
  },
  {
    title: "Orchard Hours",
    authors: ["Tomas Brandt"],
    status: "Reading",
    progress: 0.08,
    formats: { ebook: "ERROR" },
    covers: "e",
  },
  {
    title: "The Clockmaker's Apprentice & Other Stories",
    authors: ["Noor Haddad"],
    status: "To read",
    formats: { ebook: "PAUSED" },
    covers: "e",
  },
  {
    title: "No Cover at All",
    authors: ["Lena Fox"],
    status: "To read",
    formats: { ebook: "DOWNLOADED" },
    covers: "",
  },
  {
    title: "Only the Audiobook",
    authors: ["Callum Reyes"],
    narrators: ["Priya Nair"],
    status: "Reading",
    progress: 0.63,
    formats: { audiobook: "DOWNLOADED" },
    covers: "a",
  },
  {
    title: "Nobody Signed This One",
    authors: [],
    status: "To read",
    formats: { ebook: "DOWNLOADED" },
    covers: "e",
    series: [["Loose Ends", null]],
  },
  {
    title:
      "The Lighthouse Keeper's Daughter and the Long Winter When the Sea Froze Solid From Shore to Shore",
    subtitle: "A novel in four storms, two letters and one very patient goat",
    authors: [
      "Wilhelmina Featherstonehaugh-Cholmondeley",
      "Bartholomew Oyelaran",
    ],
    narrators: ["Theo Grant", "Mara Ellison", "Priya Nair"],
    status: "Reading",
    progress: 0.42,
    formats: { ebook: "DOWNLOADED", audiobook: "NONE" },
    covers: "ea",
    description: DESCRIPTION,
  },
  {
    title: "The Salt Road",
    subtitle: "Book one",
    authors: ["Mara Ellison"],
    narrators: ["Theo Grant"],
    status: "Reading",
    progress: 0.27,
    formats: {
      readaloud: "DOWNLOADED",
      ebook: "NONE",
      audiobook: "NONE",
    },
    covers: "ea",
    description: DESCRIPTION,
    series: [["The Tidewater Cycle", 1]],
    tags: [
      "Fantasy",
      "Sea stories",
      "Slow burn",
      "Found family",
      "Winter",
      "Book club",
      "Loved it",
      "Read aloud",
    ],
    collections: ["Favourites", "For the train"],
  },
]

const COLOURS = [
  [184, 84, 80],
  [72, 118, 160],
  [94, 140, 97],
  [196, 146, 60],
  [118, 90, 158],
  [120, 120, 120],
  [40, 128, 128],
  [150, 74, 112],
  [52, 72, 110],
  [170, 104, 58],
]

const lines = ["PRAGMA foreign_keys = ON;", "BEGIN;"]
const named = { creator: new Map(), series: new Map(), tag: new Map() }
const collections = new Map()

/** The id of a creator, series or tag, which gets its row the first time it is named. */
function row(table, name) {
  const known = named[table].get(name)
  if (known) return known
  const uuid = id()
  named[table].set(name, uuid)
  lines.push(
    table === "creator"
      ? `INSERT INTO creator (uuid, name, file_as) VALUES (${sql(uuid)}, ${sql(name)}, ${sql(name)});`
      : `INSERT INTO ${table} (uuid, name) VALUES (${sql(uuid)}, ${sql(name)});`,
  )
  return uuid
}

function collection(name) {
  const known = collections.get(name)
  if (known) return known
  const uuid = id()
  collections.set(name, uuid)
  lines.push(
    `INSERT INTO collection (uuid, name) VALUES (${sql(uuid)}, ${sql(name)});`,
  )
  return uuid
}

books.forEach((book, index) => {
  const uuid = id()
  const colour = COLOURS[index % COLOURS.length]
  const covers = { e: null, a: null }
  if (book.covers.includes("e")) {
    covers.e = `books/covers/${uuid}.png`
    write(covers.e, cover(400, 600, colour))
  }
  if (book.covers.includes("a")) {
    covers.a = `books/audiocovers/${uuid}.png`
    write(covers.a, cover(500, 500, colour))
  }
  // One day apart, so that "Recently added" has a set order.
  const created = new Date(Date.UTC(2026, 10, 1 + index)).toISOString()
  lines.push(
    `INSERT INTO book (uuid, title, subtitle, description, language, ebook_cover_url, audiobook_cover_url, created_at) VALUES (${[
      uuid,
      book.title,
      book.subtitle,
      book.description,
      "en",
      covers.e,
      covers.a,
      created,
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
      `INSERT INTO book_to_collection (uuid, book_uuid, collection_uuid) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(collection(name))});`,
    )
  }
  if (book.progress !== undefined) {
    const locator = {
      href: "text/ch1.xhtml",
      type: "application/xhtml+xml",
      locations: { progression: 0.5, totalProgression: book.progress },
    }
    lines.push(
      `INSERT INTO position (uuid, book_uuid, locator, timestamp) VALUES (${sql(id())}, ${sql(uuid)}, ${sql(JSON.stringify(locator))}, ${Date.UTC(2026, 10, 20)});`,
    )
  }
})
lines.push("COMMIT;")
write("seed.sql", `${lines.join("\n")}\n`)

// --- A read-aloud book to import ----------------------------------------------------------

const SECONDS_PER_SENTENCE = 3
const SAMPLE_RATE = 22050

/** A quiet tone per sentence, with a gap after each, so the sentences can be told apart. */
function tones(sentences) {
  const samples = sentences * SECONDS_PER_SENTENCE * SAMPLE_RATE
  const data = Buffer.alloc(44 + samples * 2)
  data.write("RIFF", 0, "latin1")
  data.writeUInt32LE(36 + samples * 2, 4)
  data.write("WAVEfmt ", 8, "latin1")
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(SAMPLE_RATE, 24)
  data.writeUInt32LE(SAMPLE_RATE * 2, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write("data", 36, "latin1")
  data.writeUInt32LE(samples * 2, 40)
  for (let n = 0; n < samples; n++) {
    const time = n / SAMPLE_RATE
    const sentence = Math.floor(time / SECONDS_PER_SENTENCE)
    const loud = time % SECONDS_PER_SENTENCE < SECONDS_PER_SENTENCE - 0.4
    const pitch = 180 + (sentence % 5) * 30
    data.writeInt16LE(
      loud ? Math.round(Math.sin(2 * Math.PI * pitch * time) * 2000) : 0,
      44 + n * 2,
    )
  }
  return data
}

const chapters = [
  [
    "The Light",
    [
      "The lamp had burned for eleven winters before anyone thought to ask who trimmed the wick.",
      "Ada climbed the stairs at four, when the sky over the water went the colour of slate.",
      "She counted the steps out loud, as her mother had, and never once came to the same number.",
      "At the top the wind pushed at the glass like a hand that wanted to be let in.",
      "Below her the harbour was still, and the boats sat in it as if they had been painted there.",
      "She lit the lamp, and far out, something answered.",
    ],
  ],
  [
    "Ice",
    [
      "By morning the ice had reached the second mooring post.",
      "The children found it first and wrote their names in it with sticks.",
      "Old Peder walked out ten paces, stopped, and walked back without turning round.",
      "He said that the sea had never done this in his time, and that his time had been long.",
      "Nobody laughed, because the supply boat was already two days late.",
      "Ada marked the edge of the ice on her chart in pencil, so that she could move it.",
    ],
  ],
  [
    "The Letter",
    [
      "The letter came on foot, over the ridge, in the pocket of a woman nobody knew.",
      "It was addressed to the keeper of the light, which was a title and not a name.",
      "Ada read it at the kitchen table with her coat still on.",
      "It asked her to put the lamp out for one night.",
      "It did not say why, and it was signed by someone who had been dead for nine years.",
      "She folded it along its old creases and went up to count the stairs.",
    ],
  ],
]

const page = (title, body) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><title>${title}</title></head>
<body>${body}</body>
</html>
`

write("epub/mimetype", "application/epub+zip")
write(
  "epub/META-INF/container.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>
`,
)
write("epub/OEBPS/images/cover.png", cover(400, 600, [46, 92, 138]))

const manifest = []
const spine = []
chapters.forEach(([title, sentences], index) => {
  const name = `ch${index + 1}`
  const seconds = sentences.length * SECONDS_PER_SENTENCE
  const spans = sentences
    .map((text, n) => `<span id="${name}-s${n + 1}">${text}</span>`)
    .join(" ")
  // The first chapter also has a footnote and a list, which the reader treats on their own.
  const extra =
    index === 0
      ? `<p>Its number was painted on the door.<a epub:type="noteref" href="#fn1">1</a></p>
<ul><li>Oil</li><li>Wicks</li><li>One spare mantle</li></ul>
<aside epub:type="footnote" id="fn1"><p>Forty-one. The four had faded.</p></aside>`
      : ""
  write(
    `epub/OEBPS/text/${name}.xhtml`,
    page(title, `<h1>${title}</h1>\n<p>${spans}</p>\n${extra}`),
  )
  write(`epub/OEBPS/audio/${name}.wav`, tones(sentences.length))
  write(
    `epub/OEBPS/smil/${name}.smil`,
    `<?xml version="1.0" encoding="UTF-8"?>
<smil xmlns="http://www.w3.org/ns/SMIL" xmlns:epub="http://www.idpf.org/2007/ops" version="3.0">
<body><seq id="seq" epub:textref="../text/${name}.xhtml" epub:type="chapter">
${sentences
  .map(
    (_, n) =>
      `<par id="par${n + 1}"><text src="../text/${name}.xhtml#${name}-s${n + 1}"/><audio src="../audio/${name}.m4a" clipBegin="${n * SECONDS_PER_SENTENCE}.000s" clipEnd="${(n + 1) * SECONDS_PER_SENTENCE}.000s"/></par>`,
  )
  .join("\n")}
</seq></body>
</smil>
`,
  )
  manifest.push(
    `<item id="${name}" href="text/${name}.xhtml" media-type="application/xhtml+xml" media-overlay="${name}-smil"/>`,
    `<item id="${name}-smil" href="smil/${name}.smil" media-type="application/smil+xml"/>`,
    `<item id="${name}-audio" href="audio/${name}.m4a" media-type="audio/mp4"/>`,
  )
  spine.push({ name, title, seconds })
})

write(
  "epub/OEBPS/nav.xhtml",
  page(
    "Contents",
    `<nav epub:type="toc"><h1>Contents</h1><ol>${spine
      .map(
        ({ name, title }) =>
          `<li><a href="text/${name}.xhtml">${title}</a></li>`,
      )
      .join("")}</ol></nav>`,
  ),
)

const clock = (seconds) =>
  `0:${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}.000`
write(
  "epub/OEBPS/content.opf",
  `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">urn:uuid:7d9f3c1e-5a40-4a53-9a0b-2f6b8d1c4e55</dc:identifier>
<dc:title>The Lamp at Gull Point</dc:title>
<dc:creator id="author">Ada Winterbourne</dc:creator>
<meta refines="#author" property="role" scheme="marc:relators">aut</meta>
<dc:language>en</dc:language>
<dc:description>A short tale made for checking the app.</dc:description>
<dc:subject>Sea stories</dc:subject>
<meta property="dcterms:modified">2026-12-22T00:00:00Z</meta>
<meta property="media:active-class">-epub-media-overlay-active</meta>
${spine.map(({ name, seconds }) => `<meta property="media:duration" refines="#${name}-smil">${clock(seconds)}</meta>`).join("\n")}
<meta property="media:duration">${clock(spine.reduce((sum, { seconds }) => sum + seconds, 0))}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="cover" href="images/cover.png" media-type="image/png" properties="cover-image"/>
${manifest.join("\n")}
</manifest>
<spine>
${spine.map(({ name }) => `<itemref idref="${name}"/>`).join("\n")}
</spine>
</package>
`,
)
