// LOFI-FORK: a book that was removed from this phone stands on the shelves again as soon as it is
// downloaded (see docs/PLAN.md BS6, FORK.md). lofi/readerFollow.ts loads this file for its listener.
//
// It was read again and stood on no shelf, until one found "Put Back on the Shelves" in the menu.
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import { localApi } from "@/store/localApi"

import { showBook } from "./bookcase"
import { changeBookcase } from "./bookcaseStore"

startAppListening({
  matcher: localApi.endpoints.downloadBook.matchPending,
  effect: ({ meta }) => {
    changeBookcase((now) => showBook(now, meta.arg.originalArgs.bookUuid))
  },
})
