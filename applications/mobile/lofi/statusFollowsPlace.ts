// LOFI-FORK: marks a book as "Reading" or "Read" when it is read on the phone (see FORK.md).
// readerFollow.ts loads this file for its listeners.
//
// Only the server did that. A book from Files said "To read" for ever, and one of the server's until
// the next sync, so neither stood under "Currently reading" while it was read, nor under "Read".
import { db } from "@/database/db"
import { getStatusByName } from "@/database/statuses"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { databaseReady } from "@/store/actions"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import { localApi } from "@/store/localApi"
import { type UUID } from "@/uuid"

/**
 * The status that a book gets at this place, or null when it keeps its own. It is the server's rule
 * (upsertPosition in applications/web/src/database/positions.ts), but a book at 0% isn't begun yet.
 */
export function statusAt(status: string, place: number) {
  if (place >= 0.98) return status === "Read" ? null : "Read"
  return place > 0 && status === "To read" ? "Reading" : null
}

/** Marks the book by its place. Whether that changed anything. */
async function mark(bookUuid: UUID, status: string, locator: ReadiumLocator) {
  const next = statusAt(status, locator.locations?.totalProgression ?? 0)
  if (!next) return false
  const { uuid: statusUuid } = await getStatusByName(next)
  // Not "dirty", so it isn't sent: the server marks its books itself when it hears of the place.
  await db
    .updateTable("bookToStatus")
    .set({ statusUuid })
    .where("bookUuid", "=", bookUuid)
    .execute()
  return true
}

const marked = () =>
  db
    .selectFrom("bookToStatus")
    .innerJoin("status", "status.uuid", "bookToStatus.statusUuid")

startAppListening({
  matcher: localApi.endpoints.updatePosition.matchFulfilled,
  effect: async (action, { dispatch }) => {
    const { bookUuid, locator } = action.meta.arg.originalArgs
    const now = await marked()
      .select("status.name")
      .where("bookToStatus.bookUuid", "=", bookUuid)
      .executeTakeFirst()
    if (now && (await mark(bookUuid, now.name, locator)))
      dispatch(localApi.util.invalidateTags(["Books"]))
  },
})

// The books from Files that were begun before the app marked them. One that the reader has put back
// under "To read" is "dirty" and stays there until it is read again.
startAppListening({
  actionCreator: databaseReady,
  effect: async (_, { dispatch }) => {
    const waiting = await marked()
      .innerJoin("book", "book.uuid", "bookToStatus.bookUuid")
      .innerJoin("position", "position.bookUuid", "book.uuid")
      .select(["book.uuid", "status.name", "position.locator"])
      .where("book.serverUuid", "is", null)
      .where("bookToStatus.dirty", "=", "false")
      .where("status.name", "=", "To read")
      .execute()
    const changes = await Promise.all(
      waiting.map(({ uuid, name, locator }) => mark(uuid, name, locator)),
    )
    if (changes.includes(true))
      dispatch(localApi.util.invalidateTags(["Books"]))
  },
})
