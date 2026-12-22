// LOFI-FORK: tells the Home Screen widget which book plays (see FORK.md). readerFollow.ts loads this
// file for its listener. The widget's episode is told by modules/podcasts/continueEpisode.ts.
import { logger } from "@/logger"
import { continueLink } from "@/modules/podcasts/continueLink"
import { Podcasts } from "@/modules/podcasts/index"
import { type RootState } from "@/store/appState"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import {
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getIsPlaying,
  getTracks,
} from "@/store/selectors/bookshelfSelectors"

/** The book that plays now and how, or null. */
function playing(state: RootState): string | null {
  return getIsPlaying(state)
    ? `${getCurrentlyPlayingBookUuid(state)} ${getCurrentlyPlayingFormat(state)}`
    : null
}

if (Podcasts !== null) {
  const keeper = Podcasts
  startAppListening({
    predicate: (_, current, previous) =>
      playing(current) !== null && playing(current) !== playing(previous),
    effect: async (_, listenerApi) => {
      const state = listenerApi.getState()
      const book = getCurrentlyPlayingBookUuid(state)
      const format = getCurrentlyPlayingFormat(state)
      const track = getTracks(state)[0]
      if (!book || !track || !format || format === "ebook") return
      try {
        await keeper.keepForWidget({
          kind: "book",
          title: track.bookTitle,
          by: track.author ?? "",
          link: continueLink({ book, format }),
          cover: track.coverUri,
          playing: true,
        })
      } catch (error) {
        logger.error("The widget was not told which book plays")
        logger.error(error)
      }
    },
  })
}
