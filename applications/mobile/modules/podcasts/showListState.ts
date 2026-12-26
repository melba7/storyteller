// LOFI-FORK: which of a show's episodes are listed now (see docs/POLISH-DESIGN.md, FORK.md).
//
// On the open iPhone Duo a show's episodes stand at the right of the show's page and at the right of
// the page of an episode that was opened from it. Both are the same list, so what it is filtered by
// and searched for is kept here and not in a page. It goes when the last page with it has gone.
import { type EpisodeFilter } from "./episodeRowLook"

export interface ShowListState {
  filter: EpisodeFilter
  /** What is typed in the field above the episodes. */
  term: string
}

const FRESH: ShowListState = { filter: "all", term: "" }

/** The lists that pages show now, by their show. */
export function createShowLists() {
  const lists = new Map<
    string,
    { state: ShowListState; pages: Set<() => void> }
  >()
  return {
    get: (showId: string): ShowListState => lists.get(showId)?.state ?? FRESH,
    set(showId: string, change: Partial<ShowListState>) {
      const list = lists.get(showId)
      if (!list) return
      list.state = { ...list.state, ...change }
      for (const tell of [...list.pages]) tell()
    },
    subscribe(showId: string, tell: () => void): () => void {
      const list = lists.get(showId) ?? { state: FRESH, pages: new Set() }
      lists.set(showId, list)
      list.pages.add(tell)
      return () => {
        list.pages.delete(tell)
        if (list.pages.size === 0 && lists.get(showId) === list)
          lists.delete(showId)
      }
    },
  }
}

export const showLists = createShowLists()
