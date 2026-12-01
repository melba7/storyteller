// LOFI-FORK: the podcasts section's library layout (see FORK.md).
//
// The Shows page's saved layout and order, read once while the app starts (warmUp.ts), so the
// page draws in it at once instead of showing a spinner while it reads. The storage is passed
// in, so tests need no phone.
import { DEFAULT_VIEW, type LibraryView, parseLibraryView } from "./libraryView"

/** The one call of AsyncStorage that reading uses. */
export interface ViewStorage {
  getItem(key: string): Promise<string | null>
}

export const LIBRARY_VIEW_KEY = "podcasts.libraryView"

let saved: LibraryView | null = null

/** The layout read or chosen most recently, or null when it has not been read yet. */
export function savedLibraryView(): LibraryView | null {
  return saved
}

/** Keeps a layout the person chose, for the next screen that opens. */
export function rememberLibraryView(view: LibraryView): void {
  saved = view
}

/** For tests: forget the kept layout. */
export function forgetLibraryView(): void {
  saved = null
}

/** Reads the saved layout; one that can't be read is the default. Never rejects. */
export async function readLibraryView(
  storage: ViewStorage,
): Promise<LibraryView> {
  try {
    return parseLibraryView(await storage.getItem(LIBRARY_VIEW_KEY))
  } catch {
    return DEFAULT_VIEW
  }
}

/** Reads the saved layout and keeps it, unless one was chosen while it was being read. */
export async function warmLibraryView(storage: ViewStorage): Promise<void> {
  const read = await readLibraryView(storage)
  saved ??= read
}
