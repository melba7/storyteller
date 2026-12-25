// LOFI-FORK: a bookmark at the place of the book that plays (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { shallowEqual, useStore } from "react-redux"

import { type BookWithRelations } from "@/database/books"
import { logger } from "@/logger"
import {
  areLocatorsEqual,
  buildAudiobookLocator,
  getAudiobookLocatorPosition,
} from "@/modules/readium"
import { type RootState, useAppSelector } from "@/store/appState"
import {
  useCreateBookmarkMutation,
  useDeleteBookmarksMutation,
  useGetBookBookmarksQuery,
} from "@/store/localApi"
import {
  getCurrentTrack,
  getPosition,
  getTracks,
} from "@/store/selectors/bookshelfSelectors"
import { randomUUID } from "@/uuid"

import { fileStarts } from "./bookChapters"
import { type BookFormat, getAudioPlace } from "./playingBook"

/** A bookmark of an audiobook is "here" as long as it is no further away than this. */
const HERE_SECONDS = 2

/**
 * An audiobook's bookmark is a second in a file. One of a book with text is a place in the text,
 * the one the book is saved at.
 */
export function useBookmarkHere(
  book: BookWithRelations | null | undefined,
  format: BookFormat,
) {
  const store = useStore<RootState>()
  const [createBookmark] = useCreateBookmarkMutation()
  const [deleteBookmarks] = useDeleteBookmarksMutation()
  const { data: bookmarks } = useGetBookBookmarksQuery(
    book ? { bookUuid: book.uuid } : skipToken,
  )
  const saved = book?.position?.locator

  // Drawn again only when the bookmarks at this place change.
  const here = useAppSelector((state) => {
    if (!bookmarks) return []
    if (format !== "audiobook") {
      return saved
        ? bookmarks.filter(({ locator }) => areLocatorsEqual(locator, saved))
        : []
    }
    const tracks = getTracks(state)
    const starts = fileStarts(tracks)
    const { file, position } = getAudioPlace(state)
    const now = (starts[file] ?? 0) + position
    return bookmarks.filter(({ locator }) => {
      const index = tracks.findIndex(
        ({ relativeUri }) => relativeUri === locator.href,
      )
      if (index < 0) return false
      const at = starts[index]! + getAudiobookLocatorPosition(locator)
      return Math.abs(at - now) <= HERE_SECONDS
    })
  }, shallowEqual)

  return {
    marked: here.length > 0,
    remove: () => {
      if (!book) return
      const bookmarkUuids = here.map(({ uuid }) => uuid)
      void deleteBookmarks({ bookUuid: book.uuid, bookmarkUuids })
    },
    /** Answers with the way to take it back, or null when there is no place yet. */
    add: async (): Promise<(() => void) | null> => {
      if (!book) return null
      const state = store.getState()
      const track = getCurrentTrack(state)
      const locator =
        format === "audiobook"
          ? track &&
            buildAudiobookLocator(getTracks(state), track, getPosition(state))
          : saved
      if (!locator) return null
      const uuid = randomUUID()
      const bookUuid = book.uuid
      try {
        await createBookmark({ uuid, bookUuid, locator }).unwrap()
      } catch (error) {
        logger.error(`The bookmark was not saved: ${String(error)}`)
        return null
      }
      return () => void deleteBookmarks({ bookUuid, bookmarkUuids: [uuid] })
    },
  }
}
