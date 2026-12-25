// LOFI-FORK: whether a page stands in the tabs (see FORK.md).
import { createContext, use } from "react"

/** Given by the tabs' layout (app/(root)/podcasts/(tabs)/_layout.tsx). */
export const InTabs = createContext(false)

/** In the tabs the tab bar carries the mini player, so a page there draws none of its own. */
export function useInTabs(): boolean {
  return use(InTabs)
}
