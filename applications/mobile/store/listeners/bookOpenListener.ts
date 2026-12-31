import { File } from "expo-file-system"

import { db } from "@/database/db"
import { describeError } from "@/describeError"
import { endLoadingOnFailure } from "@/lofi/bookOpenFailure" // LOFI-FORK
import { sentenceFrom } from "@/lofi/bookPlace" // LOFI-FORK
import { leaveBook } from "@/lofi/keepPlace" // LOFI-FORK
import { openWithSentences } from "@/lofi/openSentences" // LOFI-FORK
import { furtherPlace, movedTo } from "@/lofi/tellPlaces" // LOFI-FORK
import { logger } from "@/logger"
import {
  type ReadiumManifest,
  Storyteller,
  getClip,
  openPublication,
} from "@/modules/readium"
import {
  type ReadiumClip,
  type ReadiumLocator,
  type StorytellerTrack,
} from "@/modules/readium/src/Readium.types"
import { localApi } from "@/store/localApi"
import {
  isStandaloneAudiobookLocator,
  positionForProgression,
} from "@/store/locatorFormat"
import { getLocalBookExtractedUrl } from "@/store/persistence/files"
import { getPlaybackRateFromAudioPreferences } from "@/store/selectors/bookshelfSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { generateTracks } from "@/store/tracks"
import { randomUUID } from "@/uuid"

import { startAppListening } from "./listenerMiddleware"

startAppListening({
  actionCreator: bookshelfSlice.actions.bookOpened,
  // LOFI-FORK: an open that throws ends the loading, see FORK.md
  effect: endLoadingOnFailure(async (action, listenerApi) => {
    listenerApi.cancelActiveListeners()

    const { bookUuid, format } = action.payload
    logger.debug(`Book opened: ${bookUuid}`)

    const {
      currentlyPlayingBookUuid: previouslyPlayingBookUuid,
      currentlyPlayingFormat: previouslyPlayingFormat,
      tracks: currentTracks,
      isAudioLoading: wasAudioLoading, // LOFI-FORK
    } = listenerApi.getOriginalState().bookshelf
    const { bookshelf: before } = listenerApi.getOriginalState() // LOFI-FORK

    if (
      previouslyPlayingBookUuid === bookUuid &&
      previouslyPlayingFormat === format &&
      // LOFI-FORK: a reopen while the first load runs must load, see FORK.md
      !wasAudioLoading &&
      (format === "ebook" || currentTracks.length > 0)
    ) {
      logger.debug(`Book already opened and loaded, doing nothing`)
      listenerApi.dispatch(
        bookshelfSlice.actions.playerQueued({ tracks: currentTracks }),
      )
      return
    }

    // always unload to handle race conditions where a previous
    // swipe-away unload may still be in-flight
    logger.debug(`Unloading audio player before loading new book`)
    await Storyteller.pause()
    // LOFI-FORK: what was heard of the book before since its last pause was lost
    await leaveBook(before, listenerApi.dispatch)

    listenerApi.throwIfCancelled()

    let book = await listenerApi
      .dispatch(
        localApi.endpoints.getBook.initiate(
          { uuid: bookUuid },
          { subscribe: false },
        ),
      )
      .unwrap()

    if (!book) {
      listenerApi.dispatch(
        bookshelfSlice.actions.playerQueued({ tracks: currentTracks }),
      )
      return
    }

    listenerApi.throwIfCancelled()

    const further = furtherPlace(book, listenerApi.dispatch) // LOFI-FORK
    let clips: ReadiumClip[] | undefined = [] // LOFI-FORK: undefined are read when they are needed

    if (format === "audiobook") {
      if (!book.position) {
        logger.debug(
          "No local position for this audiobook, starting at beginning",
        )
        const manifestFile = new File(
          getLocalBookExtractedUrl(book.uuid, format),
          "manifest.audiobook-manifest",
        )
        const manifestText = await manifestFile.text()
        const manifest = JSON.parse(manifestText) as ReadiumManifest

        await db
          .insertInto("position")
          .values({
            uuid: randomUUID(),
            bookUuid,
            locator: JSON.stringify({
              href: manifest.readingOrder[0]!.href,
              type: manifest.readingOrder[0]!.type,
              locations: {
                fragments: ["t=0"],
                progression: 0,
                totalProgression: 0,
              },
            }) as unknown as ReadiumLocator,
            // LOFI-FORK: with the time of now it overwrote the place on another device
            timestamp: 0,
          })
          .execute()
      }
    } else {
      logger.debug("Opening Readium publication")

      // LOFI-FORK: the stored sentences stay text on their way to iOS, which has the book open then
      const isOpen =
        format === "readaloud" &&
        (await openWithSentences(
          book.uuid,
          getLocalBookExtractedUrl(book.uuid, format),
        ))
      if (isOpen) clips = undefined

      const storedClips =
        format === "readaloud" && !isOpen // LOFI-FORK
          ? await listenerApi
              .dispatch(
                localApi.endpoints.getBookOverlayClips.initiate(
                  { bookUuid },
                  { forceRefetch: true, subscribe: false },
                ),
              )
              .unwrap()
          : undefined

      await openPublication(
        book.uuid,
        getLocalBookExtractedUrl(book.uuid, format),
        // An empty clip list can mean the publication was cached while it was
        // parsed as another format, so passing undefined lets the native side parse the
        // overlays out of the publication on disk instead of trusting the cache.
        storedClips?.length ? storedClips : undefined,
      )

      if (format === "readaloud" && !isOpen) {
        // LOFI-FORK: a long book's ten thousand sentences came straight back from the native side
        clips = storedClips?.length
          ? storedClips
          : await Storyteller.getOverlayClips(bookUuid)

        if (!storedClips?.length && clips.length) {
          logger.debug(`Parsed ${clips.length} clips from media overlay`)

          await db
            .updateTable("readaloud")
            .set({ clips: JSON.stringify(clips) as unknown as ReadiumClip[] })
            .where("bookUuid", "=", bookUuid)
            .execute()
        }
      }

      if (!book.position) {
        logger.debug("No local position for this book, starting at beginning")

        const positions = await listenerApi
          .dispatch(
            localApi.endpoints.getBookPositions.initiate(
              { bookUuid, format },
              { forceRefetch: true, subscribe: false },
            ),
          )
          .unwrap()

        await db
          .insertInto("position")
          .values({
            uuid: randomUUID(),
            bookUuid,
            locator: JSON.stringify(
              positions![0]!,
            ) as unknown as ReadiumLocator,
            timestamp: 0, // LOFI-FORK: as above
          })
          .execute()
      }
    }

    // LOFI-FORK: the first sentence here overwrote the place that another device read to since
    book = await movedTo(book, await further, listenerApi.dispatch)

    listenerApi.throwIfCancelled()

    let positions: ReadiumLocator[] | null = null
    if (format !== "audiobook") {
      positions = await listenerApi
        .dispatch(
          localApi.endpoints.getBookPositions.initiate(
            { bookUuid, format },
            { forceRefetch: false, subscribe: false },
          ),
        )
        .unwrap()
    }

    if (
      book.position &&
      positions &&
      isStandaloneAudiobookLocator(
        book.position.locator,
        book.audiobook?.manifest?.readingOrder.map((link) => link.href) ?? [],
      )
    ) {
      const remapped = positionForProgression(
        positions,
        book.position.locator.locations?.totalProgression,
      )

      if (remapped) {
        logger.debug(
          `Saved position ${book.position.locator.href} belongs to the standalone audiobook, remapping to ${remapped.href}`,
        )

        await listenerApi
          .dispatch(
            localApi.endpoints.updatePosition.initiate(
              {
                bookUuid,
                locator: remapped,
                timestamp: book.position.timestamp,
              },
              { track: false },
            ),
          )
          .unwrap()
      }
    }

    book = await listenerApi
      .dispatch(
        localApi.endpoints.getBook.initiate(
          { uuid: bookUuid },
          { subscribe: false },
        ),
      )
      .unwrap()

    if (!book) {
      logger.error(`Book not found: ${bookUuid}, queueing current tracks`)

      listenerApi.dispatch(
        bookshelfSlice.actions.playerQueued({ tracks: currentTracks }),
      )
      return
    }

    let tracks: StorytellerTrack[] = []
    if (format !== "ebook") {
      logger.debug(`Generating track listing for ${format}`)
      tracks = await generateTracks(book, format)
      logger.debug(`Generated ${tracks.length} tracks`)

      listenerApi.throwIfCancelled()

      let clip: { relativeUrl: string; start: number } | null = null
      if (book.position) {
        try {
          clip = await getClip(book, format, book.position.locator, positions)
        } catch (e) {
          // A position that cannot be resolved must not keep the book from opening
          logger.debug(`Could not resolve a clip for the saved position`)
          logger.debug(describeError(e))
        }

        // A remapped position names a resource but not a fragment within it, so
        // resume at the first sentence of wherever the reader was left.
        // LOFI-FORK: that was the first sentence of the whole chapter
        clip = clip ?? (await sentenceFrom(book, book.position.locator, clips))
      }

      listenerApi.throwIfCancelled()

      const bookPreferences = await listenerApi
        .dispatch(
          localApi.endpoints.getBookPreferences.initiate(
            { uuid: bookUuid },
            { subscribe: false },
          ),
        )
        .unwrap()

      listenerApi.throwIfCancelled()

      const playerSpeed = getPlaybackRateFromAudioPreferences(
        bookPreferences.audio,
        listenerApi.getState().bookshelf.playbackSpeedContext,
      )
      logger.debug(`Loading tracks into audio player`)
      await Storyteller.loadTracks(tracks)
      logger.debug(`Setting playback rate to ${playerSpeed}`)
      await Storyteller.setRate(playerSpeed)

      // Dispatch playerQueued before seekTo so that state.tracks contains the
      // new book's tracks when the native trackChanged event fires. Otherwise
      // audioTrackChanged picks up the old book's track (and its duration).
      listenerApi.dispatch(bookshelfSlice.actions.playerQueued({ tracks }))

      if (clip) {
        logger.debug(
          `Seeking to local position, ${clip.start}s at ${clip.relativeUrl}`,
        )
        await Storyteller.seekTo(clip.relativeUrl, clip.start, true)
      } else if (tracks[0]) {
        logger.debug(`No clip found, seeking to start of first track`)
        await Storyteller.seekTo(tracks[0].relativeUri, 0, true)
      }
      logger.debug("Audio queued")
    } else {
      listenerApi.dispatch(bookshelfSlice.actions.playerQueued({ tracks }))
    }

    logger.debug(`Book opened`)
  }),
})
