// LOFI-FORK: keeps the place of a book that plays (see FORK.md).
//
// The app saves the place of an audiobook when it pauses, and that of a book with sentences also at
// each sentence while the app is on the screen. What was heard since then was lost when another book
// was opened or the small player was swiped away in the middle of playing, and when the app was
// closed or the battery ran out. bookOpenListener.ts and playerListeners.ts leave a book through
// `leaveBook`, which reads the place before it empties the player, and once a minute the place is
// saved while a book plays.
import { logger } from "@/logger"
import { Storyteller, buildAudiobookLocator } from "@/modules/readium"
import { type AppDispatch } from "@/store/appState"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import { localApi } from "@/store/localApi"
import { type BookshelfState } from "@/store/slices/bookshelfSlice"

const KEEP_MS = 60 * 1000

type Place = Parameters<typeof localApi.endpoints.updatePosition.initiate>[0]

function reportFailure(error: unknown) {
  logger.error("The place of the book that plays was not kept")
  logger.error(error)
}

/** Where the player stands in the book that plays, or null when none does. */
async function placeNow(shelf: BookshelfState): Promise<Place | null> {
  const { currentlyPlayingBookUuid: bookUuid, currentlyPlayingFormat } = shelf
  // While a book loads, the player still holds the one before it.
  if (!bookUuid || !shelf.isPlaying || shelf.isAudioLoading) return null
  try {
    const [track, position, tracks, clip] = await Promise.all([
      Storyteller.getCurrentTrack(),
      Storyteller.getPosition(),
      Storyteller.getTracks(),
      Storyteller.getCurrentClip(),
    ])
    if (track?.bookUuid !== bookUuid) return null
    const locator =
      currentlyPlayingFormat === "audiobook"
        ? buildAudiobookLocator(tracks, track, position)
        : clip?.locator
    return locator ? { bookUuid, locator, timestamp: Date.now() } : null
  } catch (error) {
    reportFailure(error)
    return null
  }
}

/** A place that can't be saved must not keep the next book from opening. */
async function savePlace(place: Place | null, dispatch: AppDispatch) {
  if (!place) return
  await dispatch(
    localApi.endpoints.updatePosition.initiate(place, { track: false }),
  )
    .unwrap()
    .catch(reportFailure)
}

let leaving: Promise<unknown> = Promise.resolve()

/**
 * Empties the player and keeps the place of the book that played until then. One after the other:
 * an unload that comes late, because the sentence took long to find, would empty the player of the
 * book that was opened after it.
 */
export function leaveBook(shelf: BookshelfState, dispatch: AppDispatch) {
  const mine = leaving.then(async () => {
    const place = await placeNow(shelf)
    await Storyteller.unload()
    await savePlace(place, dispatch)
  })
  leaving = mine.catch(() => {})
  return mine
}

startAppListening({
  predicate: (_, now, before) =>
    now.bookshelf.isPlaying !== before.bookshelf.isPlaying,
  effect: async (_, listenerApi) => {
    listenerApi.cancelActiveListeners()
    while (listenerApi.getState().bookshelf.isPlaying) {
      await listenerApi.delay(KEEP_MS)
      const { bookshelf } = listenerApi.getState()
      await savePlace(await placeNow(bookshelf), listenerApi.dispatch)
    }
  },
})
