// LOFI-FORK: the voice of a read-aloud book goes along to the place that the listener picks (see
// FORK.md).
import { type ListenerEffectAPI, type UnknownAction } from "@reduxjs/toolkit"

import { type BookWithRelations } from "@/database/books"
import { Storyteller } from "@/modules/readium"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import {
  bookLocatorChanged,
  miniPlayerSliderChapterPositionChanged,
} from "@/store/actions"
import { type AppDispatch, type RootState } from "@/store/appState"
import {
  getCurrentlyPlayingBookUuid,
  getIsPlaying,
} from "@/store/selectors/bookshelfSelectors"

import { sentenceFrom } from "./bookPlace"

/** How long the slider rests until the voice goes there: a drag passes many places. */
const REST = 200

/**
 * Takes the voice along to a place that names no sentence, when the listener picked it: a chapter
 * of the contents, or the slider's place. A turned page without a sentence leaves the voice alone.
 */
export async function bringVoice(
  action: UnknownAction,
  book: BookWithRelations,
  place: ReadiumLocator,
  listener: Pick<
    ListenerEffectAPI<RootState, AppDispatch>,
    "getState" | "delay" | "throwIfCancelled"
  >,
): Promise<void> {
  if (bookLocatorChanged.match(action)) return
  if (miniPlayerSliderChapterPositionChanged.match(action)) {
    await listener.delay(REST)
  }
  const clip = await sentenceFrom(book, place)
  listener.throwIfCancelled()
  const state = listener.getState()
  if (!clip || getCurrentlyPlayingBookUuid(state) !== book.uuid) return
  // A voice that plays tells its new sentence at once: the end of the old one may have led the
  // page back in the meantime. A paused one leaves the page where the listener put it, and the
  // page tells its first whole sentence, if there is one, a moment later.
  const quiet = getIsPlaying(state) ? undefined : true
  await Storyteller.seekTo(clip.relativeUrl, clip.start, quiet)
}
