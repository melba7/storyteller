// LOFI-FORK: the tab that a page of the tabs stands in (see FORK.md).
import { createContext, use } from "react"

/** The name of the tab's group, "(library)" for one. Given by the tab's own stack (TabStack.tsx). */
export const OwnTab = createContext("")

/**
 * The tab around this page. `useSegments()` says where the whole app is: it names no tab while the
 * player or a sheet lies over the page, and another one while the page's own is hidden.
 */
export function useOwnTab(): string {
  return use(OwnTab)
}
