// LOFI-FORK: the chapters of the book that plays, read from the store (see FORK.md).
import { createSelector } from "@reduxjs/toolkit"

import { type BookWithRelations } from "@/database/books"
import { type StorytellerTrack } from "@/modules/readium/src/Readium.types"
import { type RootState } from "@/store/appState"
import { localApi } from "@/store/localApi"
import {
  getCurrentTrackIndex,
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getPosition,
  getTracks,
} from "@/store/selectors/bookshelfSelectors"

import { type AudioPlace, type BookChapter, bookChapters } from "./bookChapters"

export type BookFormat = "readaloud" | "ebook" | "audiobook"

type Audio = Pick<BookWithRelations, "audiobook" | "readaloud">

/** What a book says about its audio, before the audio is loaded. */
export const manifestOf = (book: Audio, format: BookFormat | null) =>
  format === "audiobook"
    ? book.audiobook?.manifest
    : book.readaloud?.audioManifest

/** The chapters of a book in the format that is played. */
export function chaptersOf(
  book: Audio,
  format: BookFormat | null,
  tracks: StorytellerTrack[],
): BookChapter[] {
  const manifest = manifestOf(book, format)
  return bookChapters({
    toc: manifest?.toc,
    readingOrder: manifest?.readingOrder,
    tracks,
  })
}

const NONE: BookChapter[] = []

/** The book that plays, as long as a screen shows it. */
function getPlayingBook(state: RootState) {
  const uuid = getCurrentlyPlayingBookUuid(state)
  if (uuid === null) return undefined
  return localApi.endpoints.getBook.select({ uuid })(state).data
}

export const getPlayingChapters = createSelector(
  getPlayingBook,
  getCurrentlyPlayingFormat,
  getTracks,
  (book, format, tracks) =>
    book && tracks.length > 0 ? chaptersOf(book, format, tracks) : NONE,
)

/** Where the audio is, as far as the app was told. */
export function getAudioPlace(state: RootState): AudioPlace {
  return { file: getCurrentTrackIndex(state), position: getPosition(state) }
}
