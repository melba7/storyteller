// LOFI-FORK: what was played last, for the tab bar's one mini player (see FORK.md).
//
// The two players know nothing of each other's past: a book that plays only pauses the episode, and
// after a start the app remembers an episode but no book. The Home Screen widget is told what
// starts to play, so after a start it says which of the two was last, and which book
// (lofi/continueBook.ts, modules/podcasts/continueEpisode.ts).
import { useSyncExternalStore } from "react"

import { formatOnPhone } from "@/lofi/formatOnPhone"
import { playOnceOpen, skipOnceOpen } from "@/lofi/playOnceOpen"
import { logger } from "@/logger"
import { readContinueLink } from "@/modules/podcasts/continueLink"
import { Podcasts } from "@/modules/podcasts/index"
import { showsMiniPlayer } from "@/modules/podcasts/playbackRules"
import {
  player,
  useRestoreLastEpisode,
} from "@/modules/podcasts/playerInstance"
import {
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getIsPlaying,
} from "@/store/selectors/bookshelfSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { store } from "@/store/store"
import { type UUID } from "@/uuid"

import { bookLook, keepReading, onPhone, readBook } from "./miniBooks"
import {
  type MiniBook,
  type MiniKind,
  type MiniNow,
  miniNow,
  sameMini,
} from "./miniRules"

let last: MiniKind | null = null
let remembered: MiniBook | null = null
let shown: MiniNow = null
let plays = { book: false, episode: false }
/** False only until the widget was asked. A mini player that changes at once would be seen. */
let isKnown = false
const listeners = new Set<() => void>()

/** The book that is open and can be heard. */
function openBook(): MiniBook | null {
  const state = store.getState()
  const uuid = getCurrentlyPlayingBookUuid(state)
  const format = getCurrentlyPlayingFormat(state)
  if (!uuid || !format || format === "ebook") return null
  return { uuid, format }
}

/** A book that has something to draw. One that a link asked for, or that was removed, has not. */
function ifThere(book: MiniBook | null): MiniBook | null {
  return book && bookLook(book.uuid) === "there" ? book : null
}

/** Reads both players. It runs at every tick of a clock, so it only tells what has changed. */
function read() {
  const { episode, isPlaying } = player.getView()
  const now = { book: getIsPlaying(store.getState()), episode: isPlaying }
  const book = openBook()
  if (now.book && !plays.book && book) {
    last = "book"
    remembered = book
  }
  if (now.episode && !plays.episode) last = "episode"
  plays = now
  if (!isKnown && last === null) return
  keepReading([book, remembered].flatMap((one) => one?.uuid ?? []))
  // What was shown stays until the store knows the book that is opened.
  if (book && bookLook(book.uuid) === "waits") return
  const before = ifThere(remembered)
  const next = miniNow({
    last,
    book: ifThere(book),
    // Its files may have been removed since: a tap would only say that the book did not open.
    remembered: before && onPhone(before),
    hasEpisode: showsMiniPlayer(episode, null),
  })
  if (sameMini(shown, next)) return
  shown = next
  for (const listener of [...listeners]) listener()
}

store.subscribe(read)
player.subscribe(read)

/**
 * After a start, what the widget says played last, unless something plays by now. It is asked as
 * soon as the app's code is read, so the mini player mostly has the right one from the first
 * picture on.
 */
async function restore() {
  const links = (await Podcasts?.widgetLinks()) ?? []
  const [first, ...others] = links.flatMap(
    (link) => readContinueLink(link) ?? [],
  )
  if (!first) return
  if (!("book" in first)) {
    last ??= "episode"
    read()
  }
  const book = [first, ...others].find((what) => "book" in what)
  if (book) {
    const uuid = book.book
    const format = formatOnPhone(await readBook(uuid), book.format)
    if (format) remembered ??= { uuid, format }
  }
  last ??= "book"
}

restore()
  .catch((error: unknown) => {
    logger.error("What played last was not read")
    logger.error(error)
  })
  .finally(() => {
    isKnown = true
    read()
  })

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** What the mini player shows. Call it in the tabs' layout, which is always there. */
export function useMiniNow(): MiniNow {
  useRestoreLastEpisode()
  return useSyncExternalStore(subscribe, () => shown)
}

/** Whether there is a mini player at all. */
export function useHasMini(): boolean {
  return useSyncExternalStore(subscribe, () => shown !== null)
}

/** Opens a book that the app only remembers, at its place, without its page. */
function openRemembered({ uuid, format }: MiniBook): void {
  const { bookOpened, playbackSpeedContextChanged } = bookshelfSlice.actions
  store.dispatch(playbackSpeedContextChanged({ context: "listening" }))
  store.dispatch(bookOpened({ bookUuid: uuid as UUID, format }))
}

/** Plays a book that is not open yet, or that is still being opened. */
export function playRemembered(book: MiniBook, isOpening: boolean): void {
  playOnceOpen({ bookUuid: book.uuid as UUID, format: book.format })
  if (!isOpening) openRemembered(book)
}

/** Skips in a book that is not open yet, or that is still being opened. It does not play it. */
export function skipRemembered(
  book: MiniBook,
  seconds: number,
  isOpening: boolean,
): void {
  skipOnceOpen({ bookUuid: book.uuid as UUID, format: book.format }, seconds)
  if (!isOpening) openRemembered(book)
}

/** Stops the book and takes it out of the mini player. */
export function stopAndClose(): void {
  remembered = null
  last = null
  store.dispatch(bookshelfSlice.actions.miniPlayerWidgetSwiped())
  read()
}
