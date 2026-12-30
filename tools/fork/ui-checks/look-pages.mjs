// What look.sh can take pictures of (see README.md): the app's pages by their links, and the words
// of an order. Nothing in here touches a simulator, so all of it is tested (look-pages.test.mjs).

import { PHONE_POSITIONS, POSITIONS } from "./look-places.mjs"

const HOME = "podcasts/(tabs)/(home)"
const NEW = "podcasts/(tabs)/(new)"
const LIBRARY = "podcasts/(tabs)/(library)"
const SEARCH = "podcasts/(tabs)/(search)"
const PROFILE = "podcasts/account"
const PLAYER = "listen/{lamp}?format=readaloud"
const READER = "read/{lamp}?format=readaloud"
const inBook = "uuid={lamp}&format=readaloud&mode=text"
/** The way to a page of settings: the account sheet, and the pages one goes through in it. */
const inProfile = (...pages) => [
  HOME,
  PROFILE,
  ...pages.map((page) => `${PROFILE}/${page}`),
]

/**
 * Every page by its name, which never changes, so that two builds can be compared. The links are
 * opened one after the other, and the last one is the page. A page called
 * "empty-…" is looked at before the app is filled. The footnote's sheet is the one page that no
 * link can open: it shows the note one has tapped.
 */
const LINKS = {
  // Links to Books keep upstream's addresses, and the app leads them into its tabs.
  "books-home": [],
  "books-new": [`${NEW}/books`],
  "books-library": [`${LIBRARY}/books`],
  book: ["book/{book}"],
  "book-server": ["book/{bookServer}"],
  "book-long": ["book/{bookLong}"],
  "book-light": ["book/{bookLight}"],
  "book-dark": ["book/{bookDark}"],
  "book-audio": ["book/{bookAudio}"],
  "book-plain": ["book/{bookNoCover}"],
  "book-failed": ["book/{bookFailed}"],
  shelf: ["shelf/on-device"],
  "books-search": ["search"],
  author: ["author/{author}"],
  "author-long": ["author/{authorLong}"],
  narrator: ["narrator/{narrator}"],
  series: ["series/{series}"],
  "series-long": ["series/{seriesLong}"],
  collection: ["collection/{collection}"],
  tag: ["tag/{tag}"],
  settings: ["settings"],
  server: ["settings", "server"],
  "listening-stats": ["settings", "listening-stats"],
  log: ["settings", "log"],
  themes: ["settings", "custom-theme"],
  "theme-new": ["settings", "custom-theme", "custom-theme/new"],
  "theme-edit": ["settings", "custom-theme", "custom-theme/Sepia"],
  fonts: ["settings", "custom-fonts"],
  "books-player": [PLAYER],
  // The Home Screen widget's link: it opens the player and plays.
  "books-player-playing": ["continue?book={lamp}&format=readaloud"],
  "books-player-chapters": [`${PLAYER}&panel=chapters`],
  // A long title, and a book whose files are not on the phone.
  "books-player-broken": ["listen/{bookLong}?format=readaloud"],
  "books-player-missing": ["listen/no-such-book?format=readaloud"],
  speed: [PLAYER, "speed-menu?uuid={lamp}"],
  sleep: [PLAYER, "sleep"],
  sounds: [PLAYER, "sounds"],
  reader: [READER],
  "reader-contents": [READER, `navigation-menu/toc?${inBook}`],
  "reader-bookmarks": [READER, `navigation-menu/bookmarks?${inBook}`],
  "reader-highlights": [READER, `navigation-menu/highlights?${inBook}`],
  "reader-search": [READER, `navigation-menu/search?${inBook}`],
  "reader-previously": [READER, `navigation-menu/previously?${inBook}`],
  "reader-ask": [READER, `navigation-menu/ask?${inBook}`],
  "reading-settings": [READER, "reading-settings"],
  "reader-speed": [READER, "speed-menu?uuid={lamp}"],
  "reader-sleep": [READER, "sleep"],
  "reader-sounds": [READER, "sounds"],
  // The sentence that is read aloud is marked. In the app the reader takes the player's place, so the
  // links put the player away first.
  "reader-playing": ["continue?book={lamp}&format=readaloud", HOME, READER],
  "reader-broken": ["read/{bookLong}?format=readaloud"],
  "reader-missing": ["read/no-such-book?format=readaloud"],
  // From the menu's "Other Time…": the field is open, and the keyboard with it.
  "sleep-other": [PLAYER, "sleep?other=yes"],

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
  // What a page shows when there is nothing: no picture and no episodes, or no such thing at all.
  "preview-bare": [`${SEARCH}/preview?feed={previewBare}`],
  "preview-gone": [`${SEARCH}/preview?feed={previewGone}`],
  "show-gone": [`${HOME}/show/look-gone`],
  "episode-gone": [`${HOME}/episode/look-gone`],
  publisher: [`${HOME}/publisher/Gull%20Point%20Radio`],
  "publisher-none": [`${HOME}/publisher/Nobody%20of%20This%20Name%20Zxq`],
  player: [HOME, "podcasts/player"],
  // The Home Screen widget's link: it opens the player and plays.
  "player-playing": [HOME, "continue?episode={episode}"],
  "player-queue": [HOME, "podcasts/player?panel=queue"],
  "player-chapters": [HOME, "podcasts/player?panel=chapters"],
  "player-notes": [HOME, "podcasts/player?panel=notes"],
  "player-bookmarks": [HOME, "podcasts/player?panel=bookmarks"],
  "player-speed": [HOME, "podcasts/player", "podcasts/speed"],
  "player-sleep": [HOME, "podcasts/player", "podcasts/sleep"],
  transcript: [HOME, "podcasts/player", "podcasts/transcript"],
  "transcript-search": [
    HOME,
    "podcasts/player",
    "podcasts/transcript?find=the",
  ],
  profile: [HOME, PROFILE],
  stats: [HOME, PROFILE, `${PROFILE}/stats`],
  "ad-results": [HOME, PROFILE, `${PROFILE}/ad-results`],
  "settings-appearance": inProfile("appearance"),
  "settings-reading": inProfile("reading"),
  "settings-themes": inProfile("reading", "themes"),
  "settings-theme-new": inProfile("reading", "themes", "theme/new"),
  "settings-theme-edit": inProfile("reading", "themes", "theme/Sepia"),
  "settings-fonts": inProfile("reading", "fonts"),
  "settings-playback": inProfile("playback"),
  "settings-downloads": inProfile("downloads"),
  "settings-ads": inProfile("ads"),
  "settings-backup": inProfile("ads", "backup"),
  "settings-notifications": inProfile("notifications"),
  "settings-sounds": inProfile("sounds"),
  "settings-credits": inProfile("sounds", "credits"),
  "settings-server": inProfile("server"),
  "settings-add-server": inProfile("server", "add-server"),
  "settings-files": inProfile("files"),
  "settings-share": inProfile("import-export"),
  "settings-about": inProfile("about"),
  "settings-log": inProfile("about", "log"),

  "empty-books-home": [],
  "empty-books-search": ["search"],
  "empty-books-new": [`${NEW}/books`],
  "empty-books-shelf": ["shelf/next-up"],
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

/** Pages that stand still before they are done, and how long they must rest, in ms. */
const REST = {
  // It shows bars for a second or two, until the phone says that it cannot write a recap.
  "reader-previously": 3000,
}

const inPodcasts = ([first]) => first?.startsWith("podcasts/") ?? false
const kindOf = (name, links) => {
  if (name.startsWith("empty-")) return "empty"
  if (name.startsWith("books-")) return "books"
  return inPodcasts(links) ? "podcasts" : "books"
}

export const PAGES = Object.entries(LINKS).map(([name, links]) => ({
  name,
  links,
  kind: kindOf(name, links),
  ...(REST[name] && { rest: REST[name] }),
}))

/** The pages that say most about the app's look, for a quick round. */
const MAIN =
  "books-home books-new books-library book shelf books-player reader settings home new library search show episode up-next player".split(
    " ",
  )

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
 * them. The first one is always a place to start from: Books' Home, or Podcasts' first page of a
 * tab. It puts away what the page before has left open, and gives the page its Back button.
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
        key.startsWith("preview") ? encodeURIComponent(ids[key]) : ids[key],
      )
    }),
  )
}

/**
 * The stops of a run: each page in every position and look, there and then back again, so that the
 * phone is folded and turned as little as possible. An app that is in one half of the screen stays
 * there when a link opens, so each half has a round of its own at the end.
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
        (n % 2 ? [...round].reverse() : round).map((stop) => ({
          page,
          ...stop,
        })),
      )
    },
  )
}

export const pictureName = (page, position, look) =>
  `${page}--${position}--${look}`
