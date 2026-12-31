// LOFI-FORK: a read-along book opens with its sentences as the text they are stored as (see FORK.md).
//
// A long book has ten thousand of them. Read as objects, frozen for the store and changed into Swift's
// one by one, they took a third of a second of every opening, also of a book that was open already.
import { Platform } from "react-native"

import { rawDb } from "@/database/db"
import ReadiumModule from "@/modules/readium/src/ReadiumModule"
import { type UUID } from "@/uuid"

/** False where the phone knows no sentences of the book yet, or where only upstream's way exists. */
export async function openWithSentences(
  bookUuid: UUID,
  uri: string,
): Promise<boolean> {
  if (Platform.OS !== "ios") return false
  const { rows } = await rawDb.execute(
    "SELECT clips FROM readaloud WHERE book_uuid = ?",
    [bookUuid],
  )
  const sentences = rows[0]?.["clips"]
  // An empty list, or none, lets iOS read the sentences out of the book itself.
  if (typeof sentences !== "string" || !sentences.startsWith("[{")) return false
  await ReadiumModule.lofiOpenPublication(bookUuid, uri, sentences)
  return true
}
