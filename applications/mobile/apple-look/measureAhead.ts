// LOFI-FORK: covers are measured before their page is opened (see FORK.md).
//
// So a page never changes its colour in front of Mo. Only pictures that are on the phone already
// are measured, one after another while nothing else is going on: it costs no data and no wait.
import { type BookWithRelations } from "@/database/books"

import { pictureOnPhone } from "./coverColor"
import {
  CAN_MEASURE,
  type CoverKind,
  bookCoverName,
  bookCoverUrl,
  coverMemory,
  measureCover,
  showPicture,
} from "./coverMain"
import { MOST_COVERS } from "./coverMemory"

/** The app has drawn its first pages by then. */
const AFTER_START = 6000
/** Shows and books share the memory, so that neither pushes the other out. */
const MOST_OF_EACH = MOST_COVERS * 0.45

let started = false

/** Called when the app has started. A second call does nothing. */
export function measureCoversAhead(): void {
  if (started || !CAN_MEASURE) return
  started = true
  setTimeout(() => {
    measureAll().catch((cause: unknown) =>
      console.warn("Couldn't measure the covers ahead", cause),
    )
  }, AFTER_START)
}

const idle = () =>
  new Promise<void>((resolve) => {
    requestIdleCallback(() => resolve(), { timeout: 3000 })
  })

async function measureAll() {
  await coverMemory.load()
  await measureShows()
  await measureBooks()
}

async function measureShows() {
  const { listShows } = await import("@/modules/podcasts/db")
  const pictures = (await listShows()).flatMap(({ imageUrl }) => imageUrl ?? [])
  for (const picture of pictures.slice(0, MOST_OF_EACH)) {
    if (coverMemory.get(picture)) continue
    await idle()
    await measureCover(picture, () => showPicture(picture, true))
  }
}

async function measureBooks() {
  const [{ store }, { localApi }, { getServers }] = await Promise.all([
    import("@/store/store"),
    import("@/store/localApi"),
    import("@/database/servers"),
  ])
  const { data: books = [] } = await store.dispatch(
    localApi.endpoints.listBooks.initiate(undefined, { subscribe: false }),
  )
  const servers = new Map(
    (await getServers()).map((server) => [server.uuid, server]),
  )
  for (const book of books.slice(0, MOST_OF_EACH)) {
    const kind = shownCover(book)
    const name = bookCoverName(book, kind)
    if (coverMemory.get(name)) continue
    const url = bookCoverUrl(
      book,
      kind,
      book.serverUuid ? servers.get(book.serverUuid) : null,
    )
    if (!url) continue
    await idle()
    await measureCover(name, () => pictureOnPhone(url))
  }
}

/** The text's cover where the book has a text, else the audiobook's, as on its page. */
const shownCover = (book: BookWithRelations): CoverKind =>
  book.ebook || book.readaloud ? "text" : "audio"
