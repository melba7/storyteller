// LOFI-FORK: the Books database for tests (see FORK.md): the app's own tables, made by its own
// migrations, in memory. A test file replaces `@/database/db` with `{ db: holder.db }`.
import { DatabaseSync } from "node:sqlite"

import {
  CamelCasePlugin,
  Kysely,
  type Migration,
  Migrator,
  ParseJSONResultsPlugin,
  SqliteDialect,
} from "kysely"

import { type DB } from "@/database/schema"

type Values = ReadonlyArray<unknown>

/** node:sqlite takes no booleans and no undefined, which the app's own driver does. */
const plain = (values: Values) =>
  values.map((value) =>
    typeof value === "boolean" ? Number(value) : (value ?? null),
  ) as never[]

/** Just enough of better-sqlite3 for Kysely's dialect. */
function driver(raw: DatabaseSync) {
  return {
    prepare(sql: string) {
      const statement = raw.prepare(sql)
      return {
        reader: statement.columns().length > 0,
        all: (values: Values) => statement.all(...plain(values)),
        run: (values: Values) => statement.run(...plain(values)),
        iterate: (values: Values) => statement.iterate(...plain(values)),
      }
    },
    close() {
      raw.close()
    },
  }
}

export async function openBooksDatabase(
  migrations: Record<string, Migration>,
): Promise<Kysely<DB>> {
  const db = new Kysely<DB>({
    dialect: new SqliteDialect({
      database: driver(new DatabaseSync(":memory:")) as never,
    }),
    plugins: [
      new CamelCasePlugin(),
      new ParseJSONResultsPlugin({ objectStrategy: "create" }),
    ],
  })
  const { error } = await new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(migrations) },
  }).migrateToLatest()
  if (error) throw error
  return db
}
