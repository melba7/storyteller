// LOFI-FORK: the books that were deleted on a server from this phone (see FORK.md).
//
// A list of the server's books that was on its way meanwhile still had them, and they came back,
// without files. listBooksListener.ts leaves them out for as long as the app runs.
import { type UUID } from "@/uuid"

const deleted = new Set<UUID>()

export function bookWasDeleted(uuid: UUID) {
  deleted.add(uuid)
}

export function withoutDeleted<Book extends { uuid: UUID }>(listed: Book[]) {
  return deleted.size ? listed.filter(({ uuid }) => !deleted.has(uuid)) : listed
}
