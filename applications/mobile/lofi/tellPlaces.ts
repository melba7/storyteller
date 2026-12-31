// LOFI-FORK: which places in books the servers are told of, and when (see FORK.md).
// positionSyncListener.ts asks here every three seconds, and bookOpenListener.ts for the book that
// opens.
//
// The place of every downloaded book was sent each time, changed or not, one after the other, and
// the one just made waited its turn. Now only what changed is sent, the last one first, and once a
// minute all of them: an older place is refused, and so the app hears that another device read on.
import { type BookWithRelations, getBook } from "@/database/books"
import { db } from "@/database/db"
import { type getDownloadedPositions } from "@/database/positions"
import { serverPositionUpdated } from "@/store/actions"
import { type AppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { serverApi } from "@/store/serverApi"
import { type UUID } from "@/uuid"

import { LATELY_MS } from "./keptRows"

type Place = Awaited<ReturnType<typeof getDownloadedPositions>>[number]

const ALL_AFTER_MS = 60_000
/** So long between two places means that the app was away: then all are due, and at once. */
const AWAY_MS = 10_000
/** A book does not open later than this because its server is slow. */
const ANSWER_MS = 700

/** By book, the time of the place that its server is known to have, and when it said so. */
const known = new Map<UUID, { timestamp: number; heard: number }>()
/** The servers that gave no answer in this round. */
const silent = new Set<UUID>()
let lastSeen = 0
let lastFull = 0

/** Books that were read lately and whose files are gone: a ride without signal may have ended them. */
function readLately() {
  return db
    .selectFrom("position")
    .selectAll("position")
    .innerJoin("book", "book.uuid", "position.bookUuid")
    .select(["book.serverUuid"])
    .where("book.serverUuid", "is not", null)
    .where("position.timestamp", ">", Date.now() - LATELY_MS)
    .execute()
}

/** The places that are due in this round: these of the `downloaded` books, and others read lately. */
export async function placesToTell(downloaded: Place[]) {
  const now = Date.now()
  const all = now - lastFull >= ALL_AFTER_MS || now - lastSeen >= AWAY_MS
  lastSeen = now
  if (all) lastFull = now
  const unheard = new Set(silent)
  silent.clear()

  const isNew = ({ bookUuid, timestamp }: Place) =>
    timestamp > 0 && known.get(bookUuid)?.timestamp !== timestamp
  // A server without an answer is asked for all again, after the others: that may take a minute.
  const isUnheard = ({ serverUuid }: Place) =>
    serverUuid !== null && unheard.has(serverUuid)
  const here = new Set(downloaded.map(({ bookUuid }) => bookUuid))
  const lately = (await readLately()).filter((it) => !here.has(it.bookUuid))
  return [
    ...downloaded.filter((it) => all || isUnheard(it) || isNew(it)),
    ...lately.filter(isNew),
  ].sort(
    (a, b) =>
      Number(isUnheard(a)) - Number(isUnheard(b)) || b.timestamp - a.timestamp,
  )
}

/** The server has the place that this book had at `timestamp`, from here or from another device. */
export function placeIsKnown(bookUuid: UUID, timestamp: number) {
  known.set(bookUuid, { timestamp, heard: Date.now() })
}

function askPlace(bookUuid: UUID, serverUuid: UUID, dispatch: AppDispatch) {
  return dispatch(
    serverApi.endpoints.getPosition.initiate(
      { bookUuid, serverUuid },
      { forceRefetch: true, subscribe: false },
    ),
  ).unwrap()
}

/**
 * Whether this place is not sent: its server gives no answer, or nobody read to it. A download
 * writes down where a book begins, and the server's rule would call the book "Reading" for it. So
 * the server is only asked whether it has a place from another device.
 */
export async function placeIsNotSent(
  { bookUuid, serverUuid, timestamp }: Place,
  dispatch: AppDispatch,
) {
  lastSeen = Date.now()
  if (!serverUuid || isSilent(serverUuid)) return true
  if (timestamp > 0) return false
  try {
    const there = await askPlace(bookUuid, serverUuid, dispatch)
    if (there.timestamp > 0)
      dispatch(serverPositionUpdated({ bookUuid, ...there }))
  } catch (error) {
    // Most often it has none, which is an answer too.
    notAnswered(serverUuid, error)
  }
  return true
}

export function isSilent(serverUuid: UUID) {
  return silent.has(serverUuid)
}

/**
 * A server that can't be reached, or that wants a new login, is left alone until the next round.
 * Each of its other places would wait up to a minute for the same answer.
 */
export function notAnswered(serverUuid: UUID | null, error: unknown) {
  const { status } = (error ?? {}) as { status?: unknown }
  if (
    serverUuid &&
    (status === "FETCH_ERROR" || status === "TIMEOUT_ERROR" || status === 401)
  )
    silent.add(serverUuid)
}

/**
 * The place that another device read to since, or null. The first sentence that plays here would
 * overwrite it, on the server too. The book's files are opened while the server is asked, also one
 * that gave no answer just now: the phone may have been taken out of a pocket a second ago.
 */
export async function furtherPlace(
  { uuid: bookUuid, serverUuid, position }: BookWithRelations,
  dispatch: AppDispatch,
) {
  const here = position?.timestamp ?? 0
  const last = known.get(bookUuid)
  const justHeard =
    last?.timestamp === here && Date.now() - last.heard < ALL_AFTER_MS
  if (!serverUuid || justHeard) return null
  const there = await Promise.race([
    askPlace(bookUuid, serverUuid, dispatch).catch(() => null),
    new Promise<null>((resolve) => setTimeout(resolve, ANSWER_MS, null)),
  ])
  if (!there || there.timestamp <= here) return null
  return { locator: there.locator, timestamp: there.timestamp }
}

/** The book at that place. It is written down once the opening book surely has a place to change. */
export async function movedTo(
  book: BookWithRelations,
  further: Awaited<ReturnType<typeof furtherPlace>>,
  dispatch: AppDispatch,
) {
  if (!further) return book
  await dispatch(
    localApi.endpoints.updatePosition.initiate(
      { bookUuid: book.uuid, ...further },
      { track: false },
    ),
  ).unwrap()
  placeIsKnown(book.uuid, further.timestamp)
  return (await getBook(book.uuid)) ?? book
}
