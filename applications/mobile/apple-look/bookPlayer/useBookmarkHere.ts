// LOFI-FORK: a bookmark at the place of the book that plays (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { Bookmark } from "lucide-react-native"
import { shallowEqual, useStore } from "react-redux"

import { showToast } from "@/apple-look/toastStore"
import { type BookWithRelations } from "@/database/books"
import { logger } from "@/logger"
import {
  areLocatorsEqual,
  buildAudiobookLocator,
  getAudiobookLocatorPosition,
} from "@/modules/readium"
import { tap } from "@/podcasts/haptics"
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
import { type UUID, randomUUID } from "@/uuid"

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

  const remove = (bookmarkUuids: UUID[]) => {
    if (book) void deleteBookmarks({ bookUuid: book.uuid, bookmarkUuids })
  }
  const add = async () => {
    if (!book) return
    const state = store.getState()
    const track = getCurrentTrack(state)
    const locator =
      format === "audiobook"
        ? track &&
          buildAudiobookLocator(getTracks(state), track, getPosition(state))
        : saved
    if (!locator) return
    const uuid = randomUUID()
    try {
      await createBookmark({ uuid, bookUuid: book.uuid, locator }).unwrap()
    } catch (error) {
      logger.error(`The bookmark was not saved: ${String(error)}`)
      return
    }
    showToast({
      text: "Bookmark added",
      symbol: { name: "bookmark.fill", fallback: Bookmark },
      undo: () => remove([uuid]),
    })
  }
  return {
    marked: here.length > 0,
    /** Sets a bookmark here, or takes away those that are. */
    toggle: () => {
      tap()
      if (here.length === 0) {
        void add()
        return
      }
      remove(here.map(({ uuid }) => uuid))
      showToast({
        text: "Bookmark removed",
        symbol: { name: "bookmark.slash", fallback: Bookmark },
      })
    },
  }
}
