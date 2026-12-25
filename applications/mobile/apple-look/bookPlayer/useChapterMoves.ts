// LOFI-FORK: the chapter that plays, and the way to the others (see FORK.md).
import { useStore } from "react-redux"

import { AUDIOBOOK_TOC_LOOKAHEAD_SECONDS, Storyteller } from "@/modules/readium"
import {
  type RootState,
  useAppDispatch,
  useAppSelector,
} from "@/store/appState"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"

import {
  type BookChapter,
  chapterAfter,
  chapterAt,
  chapterBefore,
} from "./bookChapters"
import { getAudioPlace, getPlayingChapters } from "./playingBook"

const getPresent = (state: RootState) =>
  chapterAt(
    getPlayingChapters(state),
    getAudioPlace(state),
    AUDIOBOOK_TOC_LOOKAHEAD_SECONDS,
  )

/** The chapters and which one plays. It draws again when that changes, not on every tick. */
export function usePlayingChapter() {
  const chapters = useAppSelector(getPlayingChapters)
  const index = useAppSelector(getPresent)
  return { chapters, index }
}

/** Plays from a chapter's start, and goes a chapter back or on. */
export function useChapterMoves() {
  const store = useStore<RootState>()
  const dispatch = useAppDispatch()

  const goTo = async ({ relativeUri, file, start }: BookChapter) => {
    // The page shows the new place at once. The player says so a moment later.
    if (file === getAudioPlace(store.getState()).file) {
      dispatch(bookshelfSlice.actions.audioPositionChanged({ position: start }))
    }
    await Storyteller.seekTo(relativeUri, start)
  }
  return {
    /** Plays a chapter from its start, also when the book was paused. */
    play: async (chapter: BookChapter) => {
      await goTo(chapter)
      await Storyteller.play(false)
    },
    goBack: () => {
      const state = store.getState()
      const before = chapterBefore(
        getPlayingChapters(state),
        getPresent(state),
        getAudioPlace(state),
      )
      // Without a list of contents that knows this place it goes by the files, as upstream does.
      if (before) void goTo(before)
      else void Storyteller.prev()
    },
    goOn: () => {
      const state = store.getState()
      const next = chapterAfter(getPlayingChapters(state), getPresent(state))
      if (next) void goTo(next)
      else void Storyteller.next()
    },
  }
}
