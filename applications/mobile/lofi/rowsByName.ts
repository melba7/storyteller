// LOFI-FORK: the authors, series and tags of an imported book (see FORK.md).
import { db } from "@/database/db"
import { type UUID } from "@/uuid"

type Named = { uuid: UUID; name: string }

/**
 * The rows an imported book is linked to, one for each name: the one that an earlier import made,
 * or else a new one. A server's rows are not used, because they go when the server goes.
 */
export async function rowsByName(
  table: "creator" | "series" | "tag",
  wanted: Named[],
): Promise<Named[]> {
  const names = [...new Set(wanted.map(({ name }) => name))]
  const there = await db
    .selectFrom(table)
    .select(["uuid", "name"])
    .where("name", "in", names)
    .where("serverUuid", "is", null)
    .execute()
  const known = new Set(there.map(({ name }) => name))
  const added = names
    .filter((name) => !known.has(name))
    .map((name) => wanted.find((row) => row.name === name)!)
  if (added.length) await db.insertInto(table).values(added).execute()
  const all = [...there, ...added]
  return names.map((name) => all.find((row) => row.name === name)!)
}
