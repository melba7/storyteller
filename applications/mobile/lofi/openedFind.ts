// LOFI-FORK: the place that Search or Ask anything opened last (see FORK.md).
//
// A tap on a find or a source takes the reader there, and the book's place with it. Both sheets
// keep the place from before, so that what was read stays read: a look back makes nothing unread,
// a look ahead nothing read.
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"

import { type Found } from "./bookSearch"

/** The find that was opened last, and the place that the way back leads to from there. */
export type Opened = { found: Found; from: ReadiumLocator | undefined }

let opened: Opened | null = null

export function lastOpened(): Opened | null {
  return opened
}

export function keepOpened(next: Opened) {
  opened = next
}

/** The find a look led to, while the way back still leads to where the first look began. */
export function openedFind(
  tried: Opened | null,
  returnTo: { locator: ReadiumLocator } | null | undefined,
): Found | null {
  return returnTo && returnTo.locator === tried?.from ? tried.found : null
}
