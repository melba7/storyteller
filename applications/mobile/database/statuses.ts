import { type Selectable } from "kysely"

import { type UUID } from "@/uuid"

import { db } from "./db"
import { type DB } from "./schema"

export type Status = Selectable<DB["status"]>

export function getStatus(uuid: UUID) {
  return db
    .selectFrom("status")
    .selectAll()
    .where("uuid", "=", uuid)
    .executeTakeFirstOrThrow()
}
export function getStatusByName(name: string) {
  return db
    .selectFrom("status")
    .selectAll()
    .where("name", "=", name)
    .executeTakeFirstOrThrow()
}

export function getStatuses() {
  return db.selectFrom("status").selectAll().execute()
}

export function getDirtyStatuses() {
  return (
    db
      .selectFrom("status")
      .selectAll("status")
      .innerJoin("bookToStatus", "bookToStatus.statusUuid", "status.uuid")
      .select(["bookToStatus.bookUuid", "bookToStatus.dirty"])
      // LOFI-FORK: only for the books of a server. One from Files stays "dirty" for good
      .innerJoin("book", "book.uuid", "bookToStatus.bookUuid")
      .select(["book.serverUuid"])
      .where("book.serverUuid", "is not", null)
      .where("bookToStatus.dirty", "=", "true")
      .execute()
  )
}

// LOFI-FORK: only for the status that was sent. A newer one has to be sent too
export async function setBookStatusClean(bookUuid: UUID, statusUuid: UUID) {
  await db
    .updateTable("bookToStatus")
    .set({ dirty: "false" })
    .where("bookUuid", "=", bookUuid)
    .where("statusUuid", "=", statusUuid)
    .execute()
}
