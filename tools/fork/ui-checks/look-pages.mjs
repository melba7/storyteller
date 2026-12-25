// What look.sh can take pictures of (see README.md): the app's pages by their links, the positions
// of the phone, and the words of an order. Nothing in here touches a simulator, so all of it is
// tested (look-pages.test.mjs).

const HOME = "podcasts/(tabs)/(home)"
const NEW = "podcasts/(tabs)/(new)"
const LIBRARY = "podcasts/(tabs)/(library)"
const SEARCH = "podcasts/(tabs)/(search)"
const PROFILE = "podcasts/account"
const PLAYER = "listen/{lamp}?format=readaloud"
const READER = "read/{lamp}?format=readaloud"
const inBook = "uuid={lamp}&format=readaloud&mode=text"

/**
 * Every page by its name, which never changes, so that two builds can be compared. The links are
 * opened one after the other, and the last one is the page. A page called
 * "empty-…" is looked at before the app is filled. The footnote's sheet is the one page that no
 * link can open: it shows the note one has tapped.
 */
const LINKS = {
  "books-home": [],
  book: ["book/{book}"],
  "book-server": ["book/{bookServer}"],
  "book-long": ["book/{bookLong}"],
  shelf: ["shelf/on-device"],
  "books-search": ["search"],
  author: ["author/{author}"],
  narrator: ["narrator/{narrator}"],
  series: ["series/{series}"],
  collection: ["collection/{collection}"],
  tag: ["tag/{tag}"],
  settings: ["settings"],
  server: ["settings", "server"],
  "listening-stats": ["settings", "listening-stats"],
  log: ["settings", "log"],
  themes: ["settings", "custom-theme"],
  "theme-new": ["settings", "custom-theme", "custom-theme/new"],
  fonts: ["settings", "custom-fonts"],
  "books-player": [PLAYER],
  speed: [PLAYER, "speed-menu?uuid={lamp}"],
  reader: [READER],
  "reader-contents": [READER, `navigation-menu/toc?${inBook}`],
  "reader-bookmarks": [READER, `navigation-menu/bookmarks?${inBook}`],
  "reader-highlights": [READER, `navigation-menu/highlights?${inBook}`],
  "reader-search": [READER, `navigation-menu/search?${inBook}`],
  "reader-previously": [READER, `navigation-menu/previously?${inBook}`],
  "reading-settings": [READER, "reading-settings"],

  home: [HOME],
  show: [`${HOME}/show/{show}`],
  "show-long": [`${HOME}/show/{showLong}`],
  "show-plain": [`${HOME}/show/{showPlain}`],
  "show-settings": [`${HOME}/show-settings/{show}`],
  episode: [`${HOME}/episode/{episode}`],
  "episode-new": [`${HOME}/episode/{episodeNew}`],
  latest: [`${HOME}/latest`],
  "up-next": [`${HOME}/up-next`],
  new: [NEW],
  top: [`${NEW}/category/top`],
  library: [LIBRARY],
  shows: [`${LIBRARY}/shows`],
  arrange: [`${LIBRARY}/arrange`],
  saved: [`${LIBRARY}/saved`],
  downloads: [`${LIBRARY}/downloads`],
  history: [`${LIBRARY}/history`],
  bookmarks: [`${LIBRARY}/bookmarks`],
  playlist: [`${LIBRARY}/playlist/{playlist}`],
  "playlist-own": [`${LIBRARY}/playlist/{playlistOwn}`],
  "playlist-edit": [`${LIBRARY}/playlist-edit/{playlist}`],
  "playlist-new": [`${LIBRARY}/playlist-edit/new`],
  search: [SEARCH],
  category: [`${SEARCH}/category/{genre}`],
  preview: [`${SEARCH}/preview?feed={preview}`],
  player: [HOME, "podcasts/player"],
  transcript: [HOME, "podcasts/player", "podcasts/transcript"],
  profile: [HOME, PROFILE],
  stats: [HOME, PROFILE, `${PROFILE}/stats`],
  "ad-results": [HOME, PROFILE, `${PROFILE}/ad-results`],

  "empty-books-home": [],
  "empty-books-search": ["search"],
  "empty-listening-stats": ["settings", "listening-stats"],
  "empty-home": [HOME],
  "empty-new": [NEW],
  "empty-library": [LIBRARY],
  "empty-search": [SEARCH],
  "empty-shows": [`${LIBRARY}/shows`],
  "empty-latest": [`${HOME}/latest`],
  "empty-up-next": [`${HOME}/up-next`],
  "empty-downloads": [`${LIBRARY}/downloads`],
  "empty-saved": [`${LIBRARY}/saved`],
  "empty-history": [`${LIBRARY}/history`],
  "empty-bookmarks": [`${LIBRARY}/bookmarks`],
  "empty-playlist": [`${LIBRARY}/playlist/{playlist}`],
  "empty-stats": [HOME, PROFILE, `${PROFILE}/stats`],
}

const inPodcasts = ([first]) => first?.startsWith("podcasts/") ?? false
const kindOf = (name, links) => {
  if (name.startsWith("empty-")) return "empty"
  return inPodcasts(links) ? "podcasts" : "books"
}

export const PAGES = Object.entries(LINKS).map(([name, links]) => ({
  name,
  links,
  kind: kindOf(name, links),
}))

/** The pages that say most about the app's look, for a quick round. */
const MAIN =
  "books-home book shelf books-player reader settings home new library search show episode up-next player".split(
    " ",
  )

/**
 * Split View, as a person makes it: a finger takes the app by the line at the bottom of the open
 * phone and puts it down at one side, and iOS shows the Home Screen beside it. To get the whole
 * screen back, the finger moves the handle between the two halves to the far edge. Places are
 * points of the open phone (951 x 669), each with the seconds it takes to get there.
 */
const intoHalf = (side) => ({
  // 4 is dtuhidd's number for the edge below the line.
  edge: 4,
  path: [
    [475, 667, 0],
    [475, 607, 0.35],
    [475, 607, 0.5],
    [side, 335, 0.9],
    [side, 335, 0.8],
  ],
})
const outOfHalf = (side) => ({
  edge: 0,
  path: [
    [475, 335, 0],
    [475, 335, 0.2],
    [side, 335, 0.7],
    [side, 335, 0.2],
  ],
})

const OPEN = { hinge: 180, turn: "portrait", screen: "2007x2853" }
/**
 * The phone's positions, in the order in which each takes one fold or one turn from the one before.
 * `hinge` is the fold's angle, `turn` how the phone is held, `screen` the size of the screen that
 * is on then. In Split View the app has the `part` of the screen's width, and the other half is not
 * in its pictures. "phone" is an ordinary iPhone, which has no fold.
 */
export const POSITIONS = {
  closed: { hinge: 0, turn: "portrait", screen: "1398x2034" },
  half: { hinge: 130, turn: "portrait", screen: "2007x2853" },
  open: OPEN,
  "open-tall": { ...OPEN, turn: "landscape-left" },
  "half-tall": { hinge: 130, turn: "landscape-left", screen: "2007x2853" },
  "closed-side": { hinge: 0, turn: "landscape-left", screen: "1398x2034" },
  "split-left": {
    ...OPEN,
    into: intoHalf(60),
    out: outOfHalf(940),
    part: [0, 470 / 951],
  },
  "split-right": {
    ...OPEN,
    into: intoHalf(891),
    out: outOfHalf(11),
    part: [481 / 951, 1],
  },
}
export const PHONE_POSITIONS = {
  phone: { turn: "portrait" },
  "phone-side": { turn: "landscape-left" },
}

/** Bold Text and one step of text size are how Mo's phone is set. */
export const TEXTS = {
  mo: { bold: true, size: "extra-large" },
  plain: { bold: false, size: "large" },
  huge: { bold: true, size: "accessibility-extra-large" },
}

const some = (given, known, what) => {
  for (const name of given)
    if (!known.includes(name))
      throw new Error(
        `There is no ${what} called "${name}". Known: ${known.join(", ")}`,
      )
  return known.filter((name) => given.includes(name))
}

/**
 * An order from its words ("pages=home,show at=closed,open look=dark text=mo phone=duo"), with the
 * pages in the order in which they are visited. A word that nobody knows ends the run at once, or
 * an hour of pictures would be of the wrong thing.
 */
export function readOrder(words) {
  const given = {
    pages: "main",
    at: "",
    look: "dark",
    text: "mo",
    phone: "duo",
    scale: "0.5",
    fresh: "no",
    prove: "no",
  }
  for (const word of words.filter(Boolean)) {
    const [name, value] = word.split(/=(.*)/s)
    if (!(name in given) || !value)
      throw new Error(
        `"${word}" is not understood. Known: ${Object.keys(given)
          .map((known) => `${known}=`)
          .join(" ")}`,
      )
    given[name] = value
  }
  const phone = some([given.phone], ["duo", "iphone"], "phone")[0]
  const places = phone === "duo" ? POSITIONS : PHONE_POSITIONS
  const list = (text) => text.split(",").filter(Boolean)
  const groups = {
    all: PAGES.map(({ name }) => name),
    main: MAIN,
    ...Object.fromEntries(
      ["books", "podcasts", "empty"].map((kind) => [
        kind,
        PAGES.filter((page) => page.kind === kind).map(({ name }) => name),
      ]),
    ),
  }
  const pages = some(
    list(given.pages).flatMap((name) => groups[name] ?? [name]),
    groups.all,
    "page",
  )
  const at =
    given.at === "all"
      ? Object.keys(places)
      : some(
          list(given.at || (phone === "duo" ? "closed,open" : "phone")),
          Object.keys(places),
          "position",
        )
  const looks =
    given.look === "both"
      ? ["dark", "light"]
      : some(list(given.look), ["dark", "light"], "look")
  const text = some([given.text], Object.keys(TEXTS), "text")[0]
  const scale = Number(given.scale)
  if (!(scale > 0.1 && scale <= 1))
    throw new Error("scale= is a number from 0.1 to 1.")
  return {
    phone,
    pages: PAGES.filter(({ name }) => pages.includes(name)),
    at,
    looks,
    text,
    scale,
    fresh: given.fresh === "yes",
    prove: given.prove === "yes",
  }
}

/**
 * The links that lead to the page, one after the other, with the ids of the made-up library in
 * them. The first one is always a place to start from: Books home, or the first page of a tab of
 * Podcasts. It puts away what the page before has left open, and gives the page its Back button.
 * From a page of Books the way to Podcasts leads over Books home too: with a sheet of the reader
 * open, all of Podcasts would come up inside another sheet.
 */
export function wayTo({ name, links }, ids, before) {
  const tab = /^podcasts\/\(tabs\)\/\(\w+\)/.exec(links[0] ?? "")?.[0] ?? ""
  const way = links[0] === tab ? [...links] : [tab, ...links]
  if (tab && before && !inPodcasts(before.links)) way.unshift("")
  return way.map((link) =>
    link.replaceAll(/\{(\w+)\}/g, (_, key) => {
      if (!ids[key])
        throw new Error(`The page "${name}" needs the id of "${key}".`)
      // The feed's address is itself an address inside a link, so it is written so twice.
      return encodeURIComponent(
        key === "preview" ? encodeURIComponent(ids[key]) : ids[key],
      )
    }),
  )
}

/**
 * The stops of a run: each page in every position and look, there and then back again, so that the
 * phone is folded and turned as little as possible. The first stop of a page opens it. An app that
 * is in one half of the screen stays there when a link opens, so each half has a round of its own at
 * the end.
 */
export function stops(pages, at, looks) {
  const half = (position) => POSITIONS[position]?.into !== undefined
  const whole = at.filter((position) => !half(position))
  return [whole, ...at.filter(half).map((position) => [position])].flatMap(
    (places) => {
      const round = looks.flatMap((look, n) =>
        (n % 2 ? [...places].reverse() : places).map((position) => ({
          position,
          look,
        })),
      )
      return pages.flatMap((page, n) =>
        (n % 2 ? [...round].reverse() : round).map((stop, first) => ({
          page,
          ...stop,
          opens: first === 0,
        })),
      )
    },
  )
}

export const pictureName = (page, position, look) =>
  `${page}--${position}--${look}`
