// LOFI-FORK: "End of Chapter" for a book's sleep timer (see FORK.md).
//
// The player stops a book at a time of the clock, in Swift, so that it works while the phone is
// locked. This keeps that time at the end of the chapter. It is worked out again when the book
// starts, jumps or changes its speed, and now and then on the way, because a skip from the lock
// screen is not told to the app. Upstream's own timer (store/slices/sleepTimerSlice.ts) stays off
// meanwhile, so it neither moves the time nor asks afterwards whether to start again.
import { type ListenerEffectAPI, createAction, isAnyOf } from "@reduxjs/toolkit"
import { useSyncExternalStore } from "react"

import {
  type AudioPlace,
  type BookChapter,
  chapterAt,
  fileStarts,
} from "@/apple-look/bookPlayer/bookChapters"
import {
  chaptersOf,
  getAudioPlace,
  getPlayingChapters,
} from "@/apple-look/bookPlayer/playingBook"
import { logger } from "@/logger"
import { AUDIOBOOK_TOC_LOOKAHEAD_SECONDS, Storyteller } from "@/modules/readium"
import { type AppDispatch, type RootState } from "@/store/appState"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import { localApi } from "@/store/localApi"
import {
  getPlaybackRate,
  getPlaybackRateFromAudioPreferences,
} from "@/store/selectors/bookshelfSelectors"
import { sleepTimerSlice } from "@/store/slices/sleepTimerSlice"
import { type UUID } from "@/uuid"

/** The book stops at the end of the chapter that plays. */
export const chapterSleepChosen = createAction("lofi/chapterSleepChosen")
/** It plays on after all. */
export const chapterSleepEnded = createAction("lofi/chapterSleepEnded")

/** The chapter it stops after, by its first and last second in the whole book. */
type Span = { from: number; to: number }
type ChapterSleep = Span & { bookUuid: UUID }
type Store = Pick<
  ListenerEffectAPI<RootState, AppDispatch>,
  "dispatch" | "getState"
>

/** A little further back than the chapter's start is still this chapter: a skip, a rewind. */
const BEFORE_SECONDS = 30
/** The time that was set is wrong from here on: a jump, another speed. */
const WRONG_MS = 1500
/** So close to the end the time is no longer worked out again. */
const LAST_MS = 4000

let sleep: ChapterSleep | null = null
/** What Swift was told last, and the speed it goes by. Null while the book is paused. */
let told: { deadline: number; rate: number } | null = null
/** The last time of all, also after the pause that it brought. */
let lastDeadline: number | null = null
let check: ReturnType<typeof setTimeout> | undefined
/** Only the newest look at the player counts. */
let looks = 0
const readers = new Set<() => void>()

function setSleep(next: ChapterSleep | null) {
  sleep = next
  for (const tell of readers) tell()
}

function tellPlayer(next: typeof told) {
  clearTimeout(check)
  told = next
  if (next) lastDeadline = next.deadline
  Storyteller.setSleepTimer(next?.deadline ?? null).catch(reportFailure)
}

function reportFailure(error: unknown) {
  logger.error("The sleep timer for the end of the chapter did not work")
  logger.error(error)
}

/** Forgets the chapter, and unless `byClock` (another timer sets its own) the time for it. */
function end(byClock = false) {
  if (sleep === null) return
  looks += 1
  setSleep(null)
  if (byClock) clearTimeout(check)
  else tellPlayer(null)
  told = null
  lastDeadline = null
}

const secondsAt = (starts: readonly number[], file: number, second: number) =>
  (starts[file] ?? starts.at(-1) ?? 0) + second

function chapterAround(
  chapters: readonly BookChapter[],
  starts: readonly number[],
  place: AudioPlace,
): Span | null {
  const index = chapterAt(chapters, place, AUDIOBOOK_TOC_LOOKAHEAD_SECONDS)
  const chapter = chapters[index]
  if (!chapter) return null
  const after = chapters[index + 1]
  return {
    from: secondsAt(starts, chapter.file, chapter.start),
    to: after
      ? secondsAt(starts, after.file, after.start)
      : (starts.at(-1) ?? 0),
  }
}

/** Asks the player where it is, works out when the chapter ends there, and tells Swift. */
async function follow(store: Store) {
  const look = ++looks
  const { currentlyPlayingBookUuid: uuid, tracks } = store.getState().bookshelf
  if (sleep === null || uuid === null) return
  const local = localApi.endpoints
  const quietly = { subscribe: false }
  const [file, position, book, preferences] = await Promise.all([
    Storyteller.getCurrentTrackIndex(),
    Storyteller.getPosition(),
    store.dispatch(local.getBook.initiate({ uuid }, quietly)).unwrap(),
    store
      .dispatch(local.getBookPreferences.initiate({ uuid }, quietly))
      .unwrap(),
  ])
  if (look !== looks || !book) return

  const { bookshelf } = store.getState()
  const starts = fileStarts(tracks)
  const now = secondsAt(starts, file, position)
  const due = told !== null && Date.now() > told.deadline - LAST_MS
  if (now >= sleep.to && due) {
    end()
    await Storyteller.pause()
    return
  }
  if (now < sleep.from - BEFORE_SECONDS || now >= sleep.to) {
    const chapters = chaptersOf(book, bookshelf.currentlyPlayingFormat, tracks)
    const chapter = chapterAround(chapters, starts, { file, position })
    if (!chapter) {
      end()
      return
    }
    setSleep({ bookUuid: uuid, ...chapter })
  }
  if (!bookshelf.isPlaying) {
    if (told) tellPlayer(null)
    return
  }
  const rate = getPlaybackRateFromAudioPreferences(
    preferences.audio,
    bookshelf.playbackSpeedContext,
  )
  const left = ((sleep.to - now) / rate) * 1000
  tellPlayer({ deadline: Date.now() + left, rate })
  if (left < LAST_MS) return
  check = setTimeout(() => {
    follow(store).catch(reportFailure)
  }, left / 2)
}

/** The place or the speed the player has just told does not fit the time that was set. */
function isWrong(state: RootState): boolean {
  if (sleep === null || told === null) return false
  const { file, position } = getAudioPlace(state)
  const now = secondsAt(fileStarts(state.bookshelf.tracks), file, position)
  const rate = getPlaybackRate(state)
  const right = Date.now() + ((sleep.to - now) / rate) * 1000
  return rate !== told.rate || Math.abs(right - told.deadline) > WRONG_MS
}

startAppListening({
  actionCreator: chapterSleepChosen,
  effect: async (_, listenerApi) => {
    const state = listenerApi.getState()
    const { currentlyPlayingBookUuid: bookUuid, tracks } = state.bookshelf
    const chapter = chapterAround(
      getPlayingChapters(state),
      fileStarts(tracks),
      getAudioPlace(state),
    )
    if (bookUuid === null || !chapter) return
    if (state.sleepTimer.status !== "off") {
      listenerApi.dispatch(sleepTimerSlice.actions.cancelled())
    }
    setSleep({ bookUuid, ...chapter })
    await follow(listenerApi).catch(reportFailure)
  },
})

startAppListening({
  matcher: isAnyOf(chapterSleepEnded, sleepTimerSlice.actions.cancelled),
  effect: () => end(),
})

// A time of the clock was chosen instead.
startAppListening({
  actionCreator: sleepTimerSlice.actions.started,
  effect: () => end(true),
})

// Swift stopped the book at the end of the chapter.
startAppListening({
  actionCreator: sleepTimerSlice.actions.expired,
  effect: ({ payload }) => {
    if (payload.deadline === lastDeadline) end()
  },
})

startAppListening({
  predicate: (_, current, previous) =>
    sleep !== null && current.bookshelf !== previous.bookshelf,
  effect: async (_, listenerApi) => {
    const before = listenerApi.getOriginalState().bookshelf
    const state = listenerApi.getState()
    if (state.bookshelf.currentlyPlayingBookUuid !== sleep?.bookUuid) {
      end()
    } else if (
      state.bookshelf.isPlaying !== before.isPlaying ||
      isWrong(state)
    ) {
      await follow(listenerApi).catch(reportFailure)
    }
  },
})

const subscribe = (tell: () => void) => {
  readers.add(tell)
  return () => readers.delete(tell)
}

/** The chapter the book stops after, or null. */
export function useChapterSleep(): Span | null {
  return useSyncExternalStore(subscribe, () => sleep)
}
