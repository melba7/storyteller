// LOFI-FORK: how far a download is, on the shelves (see FORK.md). downloadListener.ts tells it.
//
// The list of books behind the shelves is read again when a download begins and ends, and only the
// book's own page heard of what lies between. The ring on a cover stood at 0 % until the book was
// there.
import { type AppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { type UUID } from "@/uuid"

/** The shelves are not drawn at each of the four steps a second. */
const REST_MS = 2000

const told = new Map<string, number>()

export function showDownload(
  dispatch: AppDispatch,
  bookUuid: UUID,
  format: "ebook" | "audiobook" | "readaloud",
  state: {
    downloadStatus?: "ERROR" | "DOWNLOADED" | "DOWNLOADING"
    downloadProgress?: number
  },
) {
  const key = `${bookUuid} ${format}`
  const now = Date.now()
  const { downloadStatus } = state
  if (downloadStatus !== "DOWNLOADING") told.delete(key)
  else if (now - (told.get(key) ?? 0) < REST_MS) return
  else told.set(key, now)
  dispatch(
    localApi.util.updateQueryData("listBooks", undefined, (books) => {
      const book = books.find(({ uuid }) => uuid === bookUuid)
      if (book?.[format]) Object.assign(book[format], state)
    }),
  )
}
