// LOFI-FORK: the room of a page that scrolls (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReadiumManifest } from "@/modules/readium/src/Readium.types"

import { type ReaderPlace } from "./readerPlace"

/**
 * On an open phone the thumbs are at the sides beside the words. There a page that is turned takes
 * taps and swipes (PageSides.tsx), and one that scrolls reaches under them, so that a finger there
 * scrolls it. Its lines keep their length and their place: LofiReaderPage.swift holds them there.
 */
export function scrollingPage({
  page,
  fold,
}: ReaderPlace): ReaderPlace["page"] {
  return fold === null ? page : { ...page, left: 0, right: 0 }
}

/** A book whose pages are pictures. They fill the room they get, and nothing of them scrolls. */
export function isPictureBook(
  manifest: ReadiumManifest | null | undefined,
): boolean {
  // The phone's Readium writes it here. The types only know the older name.
  const { layout } = (manifest?.metadata ?? {}) as { layout?: string }
  return layout === "fixed"
}
