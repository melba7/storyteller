// LOFI-FORK: what stays of a server's library when the server is removed (see FORK.md).
import { type Transaction } from "kysely"

import { type DB } from "@/database/schema"
import { type UUID } from "@/uuid"

/**
 * Deleting a server also deletes its authors, series and tags. The ones that a book kept on the
 * phone is linked to stop belonging to the server first, so the book keeps them.
 */
export async function releaseLinks(tr: Transaction<DB>, serverUuid: UUID) {
  await tr
    .updateTable("creator")
    .set({ serverUuid: null })
    .where("serverUuid", "=", serverUuid)
    .where("uuid", "in", (eb) =>
      eb.selectFrom("bookToCreator").select("creatorUuid"),
    )
    .execute()
  await tr
    .updateTable("series")
    .set({ serverUuid: null })
    .where("serverUuid", "=", serverUuid)
    .where("uuid", "in", (eb) =>
      eb.selectFrom("bookToSeries").select("seriesUuid"),
    )
    .execute()
  await tr
    .updateTable("tag")
    .set({ serverUuid: null })
    .where("serverUuid", "=", serverUuid)
    .where("uuid", "in", (eb) => eb.selectFrom("bookToTag").select("tagUuid"))
    .execute()
}
