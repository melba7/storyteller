// LOFI-FORK: how far one is in a book that is begun, at the speed it plays at (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"

import { type BookWithRelations } from "@/database/books"
import { useGetBookPreferencesQuery } from "@/store/localApi"
import { getPlaybackRateFromAudioPreferences } from "@/store/selectors/bookshelfSelectors"

import { shownProgress } from "./continueCard"

/** Every book has a speed of its own. Only a book that is begun shows a time, so only it is asked. */
export function useShownProgress(book: BookWithRelations) {
  const { data } = useGetBookPreferencesQuery(
    shownProgress(book) ? { uuid: book.uuid } : skipToken,
  )
  return shownProgress(
    book,
    getPlaybackRateFromAudioPreferences(data?.audio, "listening"),
  )
}
