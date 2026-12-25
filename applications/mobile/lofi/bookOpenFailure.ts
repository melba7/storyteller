// LOFI-FORK: puts a book away when opening it fails (see FORK.md).
//
// bookOpenListener.ts loads a book and ends the loading with playerQueued. An open that threw (a
// missing file, a publication that would not open) never got there, so the loading flag stayed on:
// the reader kept the book's page hidden, and every reopen of the same book took the stuck flag for
// a load still running. This wraps the listener's effect. A failure closes the book, so that a
// second try opens it anew, and then reports the error as before. The reader and the player say in
// their own page that the book would not open. A message says it when the book was started without
// a page, from the mini player.
import { router } from "expo-router"
import { Alert } from "react-native"

import { leaveForBook } from "@/apple-look/goToSection"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { bookPageIsUp } from "./bookPlayerPage"
import { bookDidNotOpen, bookIsOpen } from "./playOnceOpen"

/** What the wrapper needs from the listener's API. */
type OpenApi = {
  signal: AbortSignal
  dispatch: (
    action: ReturnType<typeof bookshelfSlice.actions.miniPlayerWidgetSwiped>,
  ) => unknown
  getState: () => { bookshelf: { isAudioLoading: boolean } }
}

function sayItWouldNotOpen(uuid: UUID) {
  Alert.alert(
    "This book would not open",
    "Its files may be missing or damaged. Remove it on its page, then download or import it again.",
    [
      {
        text: "Go to its page",
        onPress: () => {
          leaveForBook(router, uuid)
        },
      },
    ],
  )
}

export function endLoadingOnFailure<
  Action extends {
    payload: { bookUuid: UUID; format: "readaloud" | "ebook" | "audiobook" }
  },
  Api extends OpenApi,
>(
  open: (action: Action, api: Api) => Promise<void>,
): (action: Action, api: Api) => Promise<void> {
  return async (action, api) => {
    try {
      await open(action, api)
    } catch (error) {
      if (!api.signal.aborted) bookDidNotOpen()
      // A cancelled open was replaced by a newer one, which ends the loading itself, and a book
      // that is no longer loading is open already.
      if (!api.signal.aborted && api.getState().bookshelf.isAudioLoading) {
        api.dispatch(bookshelfSlice.actions.miniPlayerWidgetSwiped())
        if (!bookPageIsUp()) sayItWouldNotOpen(action.payload.bookUuid)
      }
      throw error
    }
    if (!api.signal.aborted) bookIsOpen(action.payload)
  }
}
