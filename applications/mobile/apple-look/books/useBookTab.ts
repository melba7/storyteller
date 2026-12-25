// LOFI-FORK: the tab that a list of books stands in, for the links to its pages (see FORK.md).
import { useSegments } from "expo-router"
import { useMemo } from "react"

import { tabBase } from "@/modules/podcasts/routes"

/**
 * What `bookRoutes.ts` needs to keep a page in its tab. It changes only with the tab, so that not
 * every cover of a shelf is drawn again whenever a page opens over it. A page above the tabs has
 * none.
 */
export function useBookTab(): readonly string[] {
  const segments: readonly string[] = useSegments()
  const base = segments.includes("(tabs)") ? tabBase(segments) : ""
  return useMemo(() => base.split("/"), [base])
}
