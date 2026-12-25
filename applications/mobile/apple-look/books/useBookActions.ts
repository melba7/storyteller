// LOFI-FORK: does what a book's menus and pills say (see FORK.md).
import { Alert } from "react-native"

import { removalQuestion, removalTakesBook } from "@/apple-look/removalQuestion"
import { type BookWithRelations } from "@/database/books"
import { useAppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"

import { type Does } from "./bookMenu"
import { type Format } from "./carryOn"
import { useCarryOn } from "./useCarryOn"

/** Nobody waits for the answers here: the library says what has changed. */
const UNTRACKED = { track: false } as const

/**
 * What the entries of a book's menu do. Taking files off the phone asks first. The book's own page
 * hears of it right before they go, and whether the whole book goes with them, and then again once
 * they are gone.
 */
export function useBookActions(
  book: BookWithRelations,
  page?: { onRemove: (wholeBook: boolean) => void; onRemoved: () => void },
) {
  const dispatch = useAppDispatch()
  const carryOn = useCarryOn()
  const { endpoints } = localApi

  function remove(format: Format) {
    const { title, message, action } = removalQuestion(book, format)
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      {
        text: action,
        style: "destructive",
        onPress: () => {
          const deleteRecord = removalTakesBook(book, format)
          page?.onRemove(deleteRecord)
          void dispatch(
            endpoints.deleteBook.initiate(
              { bookUuid: book.uuid, format, deleteRecord },
              UNTRACKED,
            ),
          ).then(page?.onRemoved)
        },
      },
    ])
  }

  return (does: Does) => {
    const bookUuid = book.uuid
    switch (does.what) {
      case "carryOn":
        carryOn(book, does.way)
        break
      case "status":
        void dispatch(
          endpoints.updateStatus.initiate(
            { bookUuid, statusUuid: does.status },
            UNTRACKED,
          ),
        )
        break
      case "download":
        void dispatch(
          endpoints.downloadBook.initiate(
            { bookUuid, format: does.format },
            UNTRACKED,
          ),
        )
        break
      case "cancel":
        void dispatch(
          endpoints.cancelDownload.initiate(
            { bookUuid, format: does.format },
            UNTRACKED,
          ),
        )
        break
      case "remove":
        remove(does.format)
    }
  }
}
