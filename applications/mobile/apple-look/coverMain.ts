// LOFI-FORK: the main colours of all covers, and where their pictures are (see FORK.md).
//
// Not imported by any test, because it opens the phone's storage and its pictures.
import AsyncStorage from "@react-native-async-storage/async-storage"
import { documentDirectory } from "expo-file-system/legacy"

import { type BookWithRelations } from "@/database/books"
import { artworkSources } from "@/modules/podcasts/artworkSource"
import { Podcasts } from "@/modules/podcasts/index"
import { getCoverUrl } from "@/store/serverApi"

import { pictureOnPhone } from "./coverColor"
import { createCoverMeasurer } from "./coverMeasure"
import { createCoverMemory } from "./coverMemory"

/** An app that was built before the measurement goes by the averages. */
export const CAN_MEASURE = Podcasts?.coverMainColor !== undefined

export const coverMemory = createCoverMemory(AsyncStorage)
void coverMemory.load()

export const measureCover = createCoverMeasurer(
  coverMemory,
  CAN_MEASURE
    ? (address) => Podcasts?.coverMainColor?.(address) ?? Promise.resolve(null)
    : null,
)

/** Every size in which a page can have drawn a show's picture. */
const DRAWN = [320, 640, 1280, 160]

/**
 * A show's picture: the one on the phone when a page has drawn it already, else its address in the
 * web, or null with `onlyKept`. An address that is neither (the picture of "Your files") has none.
 */
export async function showPicture(
  picture: string,
  onlyKept = false,
): Promise<string | null> {
  if (!/^(https?|file):/.test(picture)) return null
  const addresses = new Set(
    DRAWN.flatMap((points) => artworkSources(picture, points, 1)),
  )
  for (const address of addresses) {
    const file = await pictureOnPhone(address)
    if (file) return file
  }
  return onlyKept ? null : (artworkSources(picture, DRAWN[0]!, 1)[0] ?? null)
}

export type CoverOfBook = Pick<
  BookWithRelations,
  | "uuid"
  | "serverUuid"
  | "audiobookCoverUrl"
  | "ebookCoverUrl"
  | "textCoverSha256"
  | "audioCoverSha256"
  | "serverUpdatedAt"
>

/** A book can have one cover for its text and another for its audio. */
export type CoverKind = "audio" | "text"

/** The name under which the colour of a book's cover is kept. It changes with the picture. */
export function bookCoverName(book: CoverOfBook, kind: CoverKind): string {
  const [file, hash] =
    kind === "text"
      ? [book.ebookCoverUrl, book.textCoverSha256]
      : [book.audiobookCoverUrl, book.audioCoverSha256 ?? book.textCoverSha256]
  return `book ${kind} ${book.uuid} ${file ?? hash ?? book.serverUpdatedAt ?? ""}`
}

/** Where a book's cover is: a file on the phone, or on its server, or nowhere. */
export function bookCoverUrl(
  book: CoverOfBook,
  kind: CoverKind,
  server: { baseUrl: string } | null | undefined,
): string | null {
  const file = kind === "text" ? book.ebookCoverUrl : book.audiobookCoverUrl
  if (file) return new URL(file, documentDirectory!).toString()
  return server ? getCoverUrl(server.baseUrl, book, kind) : null
}
