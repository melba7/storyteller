// LOFI-FORK: the rows of the books that stay on the phone when they leave their server (see
// FORK.md).
import { type Kysely, type Transaction } from "kysely"

import { type BookWithRelations as ServerBook } from "@storyteller-platform/web/src/database/books"

import { type DB } from "@/database/schema"
import { type UUID, randomUUID } from "@/uuid"

/** The server is told of a book that was read here so lately, without its files as well. */
export const LATELY_MS = 30 * 24 * 60 * 60 * 1000

const FORMATS = ["audiobook", "ebook", "readaloud"] as const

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

/** Without their server nothing more of these books can be downloaded. */
export async function endDownloads(db: Kysely<DB>, bookUuids: UUID[]) {
  for (const format of FORMATS) {
    await db
      .updateTable(format)
      .set({ downloadStatus: "NONE", downloadProgress: 0 })
      .where("bookUuid", "in", bookUuids)
      .where("downloadStatus", "!=", "DOWNLOADED")
      .execute()
  }
}

/**
 * Two books that are merged on the server are one book there, with the ebook of the one and the
 * audiobook of the other. The one that stays on the phone without the server gives up the ids that
 * the server now lists under the other, because an id can stand only once in a table.
 */
export async function freeFormatIds(
  tr: Transaction<DB>,
  format: (typeof FORMATS)[number],
  listed: { uuid: UUID; bookUuid: UUID }[],
) {
  const bookOf = new Map(listed.map(({ uuid, bookUuid }) => [uuid, bookUuid]))
  const held = await tr
    .selectFrom(format)
    .select(["uuid", "bookUuid"])
    .where("uuid", "in", [...bookOf.keys()])
    .execute()
  for (const { uuid, bookUuid } of held) {
    if (bookOf.get(uuid) === bookUuid) continue
    await tr
      .updateTable(format)
      .set({ uuid: randomUUID() })
      .where("uuid", "=", uuid)
      .execute()
  }
}

/**
 * The listed books whose status on the phone stays. The server has none for some, and they went back
 * under "To Read". And it has not heard of a place that is newer here, so its status is the one from
 * before: a book that was finished in the subway stood under "Reading" again. It never hears of one
 * from long ago, whose files are gone, so that one does not hold the status back.
 */
export function keptStatuses(
  listed: ServerBook[],
  placesHere: Map<UUID, number>,
) {
  const longAgo = Date.now() - LATELY_MS
  return listed
    .filter(({ uuid, status, position }) => {
      const here = placesHere.get(uuid) ?? 0
      return !status || here > Math.max(longAgo, position?.timestamp ?? 0)
    })
    .map(({ uuid }) => uuid)
}
