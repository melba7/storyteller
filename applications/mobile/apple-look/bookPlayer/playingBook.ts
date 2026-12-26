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

/**
 * What the book that plays says about its audio, as long as a screen shows it: `null` when it says
 * nothing, `undefined` when no screen shows the book. The book itself is written anew at every
 * sentence that is read aloud (its place), this part of it is not.
 */
function getPlayingManifest(state: RootState) {
  const uuid = getCurrentlyPlayingBookUuid(state)
  if (uuid === null) return undefined
  const book = localApi.endpoints.getBook.select({ uuid })(state).data
  if (!book) return undefined
  return manifestOf(book, getCurrentlyPlayingFormat(state)) ?? null
}

export const getPlayingChapters = createSelector(
  getPlayingManifest,
  getTracks,
  (manifest, tracks) =>
    manifest !== undefined && tracks.length > 0
      ? bookChapters({
          toc: manifest?.toc,
          readingOrder: manifest?.readingOrder,
          tracks,
        })
      : NONE,
)

/** Where the audio is, as far as the app was told. */
export function getAudioPlace(state: RootState): AudioPlace {
  return { file: getCurrentTrackIndex(state), position: getPosition(state) }
}
