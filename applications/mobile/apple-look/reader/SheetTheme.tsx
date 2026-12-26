// LOFI-FORK: the colours of a sheet that the reader and the player both open, such as the sleep timer
// (see docs/POLISH-DESIGN.md, FORK.md).
import { useRootNavigationState, useRoute } from "expo-router"
import { type ReactNode } from "react"

import { ReaderTheme } from "@/apple-look/ReaderTheme"

import { isOverReader } from "./pagesOver"

/** The reading theme over the pages of a book, and the app's own everywhere else. */
export function SheetTheme({ children }: { children: ReactNode }) {
  return isOverReader(useRootNavigationState(), useRoute().key) ? (
    <ReaderTheme>{children}</ReaderTheme>
  ) : (
    children
  )
}
