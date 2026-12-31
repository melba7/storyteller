// LOFI-FORK: asks the servers for their books again after a while (see FORK.md).
//
// They were asked once, and never again for as long as the app ran, which is days while it plays:
// a new book on the server, or one that another device finished, came only with a pull.
import { type AppDispatch } from "@/store/appState"
import { serverApi } from "@/store/serverApi"
import { type UUID } from "@/uuid"

/** The list of a large library is some megabytes, so it is not asked for each time. */
const AFTER_S = 60 * 60

/** Asks each server whose last answer is older than an hour, or that has not answered yet. */
export function askForNewBooks(
  servers: { uuid: UUID }[],
  dispatch: AppDispatch,
) {
  for (const { uuid } of servers)
    void dispatch(
      serverApi.endpoints.listBooks.initiate(
        { serverUuid: uuid },
        { forceRefetch: AFTER_S, subscribe: false },
      ),
    )
}
