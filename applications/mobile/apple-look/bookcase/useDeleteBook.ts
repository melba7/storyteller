// LOFI-FORK: deleting a book from the bookcase: off this phone, or from the server for good (see
// docs/PLAN.md BS6, FORK.md).
import { Alert } from "react-native"

import { showToast } from "@/apple-look/Toast"
import { type BookWithRelations } from "@/database/books"
import { bookWasDeleted } from "@/lofi/deletedBooks"
import { useAppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { serverApi } from "@/store/serverApi"
import { type UUID } from "@/uuid"

import { hideBook, showBook } from "./bookcase"
import { changeBookcase } from "./bookcaseStore"
import { type Failure, deletingProblem, mayBeGone } from "./serverDeletion"

/** The server's own "delete a book" (DELETE /api/v2/books/:id), which upstream's app never calls. */
const deletingApi = serverApi.injectEndpoints({
  endpoints: (build) => ({
    deleteServerBook: build.mutation<
      void,
      { bookUuid: UUID; serverUuid: UUID }
    >({
      query: ({ bookUuid, serverUuid }) => ({
        // Without this the server's next scan of its folders would bring the book back.
        url: `/books/${bookUuid}?preventReImport=true`,
        serverUuid,
        method: "DELETE",
      }),
    }),
  }),
})

/**
 * Asks what to do with a book that was dropped on the bin. A book from a server can go off this
 * phone (its files and its place on the shelves; Undo, or "Put Back" in Home's menu, brings it
 * back) or be deleted from the server for everyone, after a second warning. A book that is only on
 * this phone is deleted.
 */
export function useDeleteBook() {
  const dispatch = useAppDispatch()

  function deleteHere(book: BookWithRelations) {
    return dispatch(
      localApi.endpoints.deleteBook.initiate(
        { bookUuid: book.uuid, deleteRecord: true },
        { track: false },
      ),
    ).unwrap()
  }

  function offThisPhone(book: BookWithRelations) {
    changeBookcase((now) => hideBook(now, book.uuid))
    void dispatch(
      localApi.endpoints.deleteBook.initiate(
        { bookUuid: book.uuid },
        { track: false },
      ),
    )
      .unwrap()
      .catch(() => {})
    showToast({
      text: "Removed from This Phone",
      undo: () => changeBookcase((now) => showBook(now, book.uuid)),
    })
  }

  /** Asks the server for its books: one that is no longer there was deleted, whatever it said. */
  async function isGone(bookUuid: UUID, serverUuid: UUID) {
    const { data } = await dispatch(
      serverApi.endpoints.listBooks.initiate(
        { serverUuid },
        { forceRefetch: true, subscribe: false },
      ),
    )
    return data ? !data.some(({ uuid }) => uuid === bookUuid) : false
  }

  async function deleteForGood(book: BookWithRelations, serverUuid: UUID) {
    showToast({ text: "Deleting…" })
    const { error } = await dispatch(
      deletingApi.endpoints.deleteServerBook.initiate(
        { bookUuid: book.uuid, serverUuid },
        { track: false },
      ),
    )
    const failure = error as Failure | undefined
    if (
      failure &&
      !(mayBeGone(failure) && (await isGone(book.uuid, serverUuid)))
    ) {
      showToast({ text: deletingProblem(failure) })
      return
    }
    bookWasDeleted(book.uuid)
    const text = await deleteHere(book).then(
      () => "Deleted from the Server",
      () => "Deleted from the server, but it is still on this phone.",
    )
    showToast({ text })
  }

  function fromServer(book: BookWithRelations, serverUuid: UUID) {
    Alert.alert(
      `Delete “${book.title}” for Good?`,
      "It is deleted from your Storyteller server with all its files, for everyone who uses the server, and from this phone. Your place, bookmarks and highlights go too. This can’t be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete for Good",
          style: "destructive",
          onPress: () => void deleteForGood(book, serverUuid),
        },
      ],
    )
  }

  return (book: BookWithRelations) => {
    const serverUuid = book.serverUuid
    if (!serverUuid) {
      Alert.alert(
        `Delete “${book.title}”?`,
        "The book is only on this phone. It goes with your place, bookmarks and highlights, and this can’t be undone.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => {
              deleteHere(book).catch(() =>
                showToast({ text: "Couldn’t delete the book" }),
              )
            },
          },
        ],
      )
      return
    }
    Alert.alert(`Delete “${book.title}”?`, undefined, [
      { text: "Remove from This Phone", onPress: () => offThisPhone(book) },
      {
        text: "Delete from Server…",
        style: "destructive",
        onPress: () => fromServer(book, serverUuid),
      },
      { text: "Cancel", style: "cancel" },
    ])
  }
}
