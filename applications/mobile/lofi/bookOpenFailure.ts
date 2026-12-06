// LOFI-FORK: ends a book's loading when opening it fails (see FORK.md).
//
// bookOpenListener.ts loads a book's audio and ends the loading with playerQueued. An open
// that threw (a missing file, a publication that would not open) never got there, so the
// loading flag stayed on: the reader kept the book's page hidden, and every reopen of the
// same book took the stuck flag for a load still running. This wraps the listener's effect so a
// failure ends the loading with the tracks the player already has, the way upstream's own
// "nothing to load" paths do, and then reports the error as before.
import { type StorytellerTrack } from "@/modules/readium/src/Readium.types"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"

/** What the wrapper needs from the listener's API. */
type OpenApi = {
  signal: AbortSignal
  dispatch: (
    action: ReturnType<typeof bookshelfSlice.actions.playerQueued>,
  ) => unknown
  getState: () => { bookshelf: { tracks: StorytellerTrack[] } }
}

export function endLoadingOnFailure<Action, Api extends OpenApi>(
  open: (action: Action, api: Api) => Promise<void>,
): (action: Action, api: Api) => Promise<void> {
  return async (action, api) => {
    try {
      await open(action, api)
    } catch (error) {
      // A cancelled open was replaced by a newer one, which ends the loading itself.
      if (!api.signal.aborted) {
        api.dispatch(
          bookshelfSlice.actions.playerQueued({
            tracks: api.getState().bookshelf.tracks,
          }),
        )
      }
      throw error
    }
  }
}
