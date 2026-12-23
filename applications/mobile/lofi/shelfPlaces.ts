// LOFI-FORK: shows on the shelves how far a book is read (see FORK.md). readerFollow.ts loads this
// file for its listener.
//
// The list of books behind the shelves is read again when a book, its files or its status change,
// but not when its place does. So the Continue card went on offering the book before, and the tiles
// their old percent, until the app was started again.
import { getBookPosition } from "@/database/positions"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import { localApi } from "@/store/localApi"
import { type UUID } from "@/uuid"

/** A book that is read gets a place with every sentence. The shelves are not drawn that often. */
const REST_MS = 30 * 1000

/** The books with a place that the shelves don't have yet, and the one they were told of last. */
const moved = new Set<UUID>()
let last = { book: "", at: 0 }

startAppListening({
  matcher: localApi.endpoints.updatePosition.matchFulfilled,
  effect: async (action, listenerApi) => {
    const { bookUuid } = action.meta.arg.originalArgs
    moved.add(bookUuid)
    listenerApi.cancelActiveListeners()
    const rest = Math.min(last.at + REST_MS - Date.now(), REST_MS)
    if (last.book === bookUuid && rest > 0) await listenerApi.delay(rest)

    last = { book: bookUuid, at: Date.now() }
    const uuids = [...moved]
    moved.clear()
    const places = await Promise.all(uuids.map(getBookPosition))
    listenerApi.dispatch(
      localApi.util.updateQueryData("listBooks", undefined, (books) => {
        for (const place of places) {
          const book = books.find(({ uuid }) => uuid === place?.bookUuid)
          if (book && place) book.position = place
        }
      }),
    )
  },
})
