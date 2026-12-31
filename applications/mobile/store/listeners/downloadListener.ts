// LOFI-FORK: the queue is the one of upstream's 2.13, with the downloader this version has (see
// FORK.md). A download that the app's end, a failure or a cancel interrupted hung for ever, and
// so did the books that waited behind it.
import {
  type ForkedTask,
  type ForkedTaskAPI,
  TaskAbortError,
  isAnyOf,
} from "@reduxjs/toolkit"
import { Directory, File } from "expo-file-system"
import * as FileSystem from "expo-file-system/legacy"
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake"
import * as SecureStore from "expo-secure-store"
import { type Kysely, sql } from "kysely"

import { getBook, removeBookDownloads } from "@/database/books"
import { db, rawDb } from "@/database/db"
import { type DB } from "@/database/schema"
import { getServer } from "@/database/servers"
import { describeError } from "@/describeError"
import { showDownload } from "@/lofi/shelfDownloads"
import { logger } from "@/logger"
import {
  type ReadiumManifest,
  Storyteller,
  buildAudiobookManifest,
  extractArchive,
  getPositions,
  openPublication,
} from "@/modules/readium"
import type {
  ReadiumClip,
  ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { databaseReady } from "@/store/actions"
import { type AppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import {
  deleteLocalBookFiles,
  getLocalBookArchiveUrl,
  getLocalBookExtractedUrl,
} from "@/store/persistence/files"
import { getDownloadUrl } from "@/store/serverApi"
import { transferFeedbackSlice } from "@/store/slices/transferFeedbackSlice"
import { type UUID, randomUUID } from "@/uuid"

import { createDownloadProgressHandler } from "./downloadProgress"
import { startAppListening } from "./listenerMiddleware"

type DownloadFormat = "ebook" | "audiobook" | "readaloud"

interface Download {
  bookUuid: UUID
  format: DownloadFormat
}

function getDownloadKey({ bookUuid, format }: Download) {
  return `${bookUuid}.${format}`
}

function selectDownloads(tr: Kysely<DB>, status: "DOWNLOADING" | "QUEUED") {
  return tr
    .selectFrom("audiobook")
    .select([
      "bookUuid",
      "downloadQueuePosition",
      sql.lit("audiobook").as("format"),
    ])
    .where("audiobook.downloadStatus", "=", status)
    .union(
      tr
        .selectFrom("ebook")
        .select([
          "bookUuid",
          "downloadQueuePosition",
          sql.lit("ebook").as("format"),
        ])
        .where("ebook.downloadStatus", "=", status),
    )
    .union(
      tr
        .selectFrom("readaloud")
        .select([
          "bookUuid",
          "downloadQueuePosition",
          sql.lit("readaloud").as("format"),
        ])
        .where("readaloud.downloadStatus", "=", status),
    )
    .orderBy("downloadQueuePosition", "asc")
}

/**
 * The download to run next, marked as downloading: one already marked as
 * downloading that isn't running (requested while nothing was running, or left
 * over from when the app was stopped), or else the first in the queue.
 */
async function claimNextDownload(): Promise<Download | null> {
  return db.transaction().execute(async (tr) => {
    const downloading = await selectDownloads(tr, "DOWNLOADING")
      .limit(1)
      .executeTakeFirst()
    if (downloading) {
      return {
        bookUuid: downloading.bookUuid,
        format: downloading.format as DownloadFormat,
      }
    }

    const queued = await selectDownloads(tr, "QUEUED")
      .limit(1)
      .executeTakeFirst()
    if (!queued) return null

    const next = {
      bookUuid: queued.bookUuid,
      format: queued.format as DownloadFormat,
    }
    await tr
      .updateTable(next.format)
      .set({ downloadStatus: "DOWNLOADING" })
      .where("bookUuid", "=", next.bookUuid)
      .execute()
    return next
  })
}

const queue = {
  /** The download running now. */
  current: null as { download: Download; task: ForkedTask<void> } | null,
  /**
   * How the last download ended could not be saved, so the book is still marked
   * as downloading. Starting it again at once could go on for ever.
   */
  stuck: false,
}

startAppListening({
  matcher: localApi.endpoints.cancelDownload.matchPending,
  effect: (action) => {
    const { current } = queue
    const key = getDownloadKey(action.meta.arg.originalArgs)
    if (!current || getDownloadKey(current.download) !== key) return
    logger.debug(`Cancelling download for ${key}`)
    current.task.cancel()
  },
})

// A book that is removed, by itself, with its server or in a sync (which only says that the library
// changed), takes its download along. A server that no longer answers would have kept the queue
// waiting.
startAppListening({
  matcher: isAnyOf(
    localApi.endpoints.deleteBook.matchFulfilled,
    localApi.endpoints.deleteServer.matchFulfilled,
    localApi.util.invalidateTags.match,
  ),
  effect: async () => {
    const { current } = queue
    if (!current) return
    const { bookUuid, format } = current.download
    const row = await db
      .selectFrom(format)
      .select("downloadStatus")
      .where("bookUuid", "=", bookUuid)
      .executeTakeFirst()
    if (row && row.downloadStatus !== "NONE") return
    logger.debug(`Cancelling download for ${getDownloadKey(current.download)}`)
    current.task.cancel()
  },
})

// The download queue runs for as long as the app does. Downloads run one at a
// time, each in a forked task that cancelling the download aborts. The queue
// looks for the next download whenever one ends, however it ended, and whenever
// a download is requested.
startAppListening({
  actionCreator: databaseReady,
  effect: async (_action, listenerApi) => {
    listenerApi.unsubscribe()

    // Listen for requests before looking at the queue, so a request made while
    // it looks isn't missed.
    let requested = listenerApi.take(
      localApi.endpoints.downloadBook.matchFulfilled,
    )

    for (;;) {
      let next: Download | null = null
      try {
        if (!queue.stuck) next = await claimNextDownload()
      } catch (e) {
        logger.error(`Failed to read the download queue`)
        logger.error(describeError(e))
      }

      if (!next) {
        await requested
        requested = listenerApi.take(
          localApi.endpoints.downloadBook.matchFulfilled,
        )
        queue.stuck = false
        continue
      }

      const download = next
      const downloadTask = listenerApi.fork((forkApi) =>
        runDownload(download, forkApi, listenerApi.dispatch),
      )
      queue.current = { download, task: downloadTask }

      // Settles once the download has finished cleaning up, cancelled or not.
      await downloadTask.result
      queue.current = null
    }
  },
})

/**
 * Download, extract and cache one book format, as a forked task: cancelling
 * the fork stops the transfer and cleans up. Never throws.
 */
async function runDownload(
  download: Download,
  forkApi: ForkedTaskAPI,
  dispatch: AppDispatch,
) {
  const { bookUuid, format } = download

  function updateCachedDownloadState(state: {
    downloadStatus?: "ERROR" | "DOWNLOADED" | "DOWNLOADING"
    downloadProgress?: number
  }) {
    dispatch(
      localApi.util.updateQueryData("getBook", { uuid: bookUuid }, (book) => {
        if (!book?.[format]) return
        Object.assign(book[format], state)
      }),
    )
    showDownload(dispatch, bookUuid, format, state)
  }

  function throwIfCancelled() {
    if (forkApi.signal.aborted) {
      throw new TaskAbortError(String(forkApi.signal.reason))
    }
  }

  let transfer: FileSystem.DownloadResumable | undefined
  const localBookArchiveUri = getLocalBookArchiveUrl(bookUuid, format)
  const localExtractedUri = getLocalBookExtractedUrl(bookUuid, format)
  const keepAwakeTag = `download.${getDownloadKey(download)}`

  function stopTransfer() {
    transfer?.cancelAsync().catch((e: unknown) => {
      logger.error(`Failed to stop the download of ${bookUuid} (${format})`)
      logger.error(describeError(e))
    })
  }

  const downloadProgress = createDownloadProgressHandler(
    async (isActive, progressData: FileSystem.DownloadProgressData) => {
      const { totalBytesWritten, totalBytesExpectedToWrite } = progressData
      // The total is -1 when the response has no Content-Length.
      if (totalBytesExpectedToWrite <= 0) return
      const progress = Math.round(
        (totalBytesWritten / totalBytesExpectedToWrite) * 100,
      )
      try {
        // Only while it is downloading: cancelling clears the status.
        const { numUpdatedRows } = await db
          .updateTable(format)
          .set({ downloadProgress: progress })
          .where("bookUuid", "=", bookUuid)
          .where("downloadStatus", "=", "DOWNLOADING")
          .executeTakeFirst()

        if (!isActive()) return
        // Its book or its server was removed in the meantime.
        if (!numUpdatedRows) {
          stopTransfer()
          return
        }
      } catch (e) {
        logger.error(`Failed to save the progress of ${bookUuid} (${format})`)
        logger.error(describeError(e))
        return
      }

      updateCachedDownloadState({
        downloadStatus: "DOWNLOADING",
        downloadProgress: progress,
      })

      // TODO: Support pausing
    },
    250,
  )

  function onCancel() {
    downloadProgress.cancel()
    stopTransfer()
  }
  forkApi.signal.addEventListener("abort", onCancel)

  try {
    logger.debug(`Starting download for ${bookUuid} (${format})`)
    await activateKeepAwakeAsync(keepAwakeTag)
    const book = await forkApi.pause(getBook(bookUuid))
    if (!book) throw new TaskAbortError("download-cleared")

    // A cancel can land after the queue claimed this download and before the
    // cancel listener could see it running.
    if (book[format]?.downloadStatus !== "DOWNLOADING") {
      throw new TaskAbortError("download-cleared")
    }

    if (!book.serverUuid) {
      throw new Error(
        `Attempted to download a book that did not originate from a server`,
      )
    }
    const server = await forkApi.pause(getServer(book.serverUuid))
    const token = await forkApi.pause(
      SecureStore.getItemAsync(`server.${server.uuid}.token`),
    )

    const archiveFile = new File(localBookArchiveUri)
    archiveFile.parentDirectory.create({
      idempotent: true,
      intermediates: true,
    })

    transfer = FileSystem.createDownloadResumable(
      getDownloadUrl(server.baseUrl, bookUuid, format),
      localBookArchiveUri,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(format === "audiobook" && {
            Accept: "application/audiobook+zip",
          }),
        },
      },
      downloadProgress.update,
    )
    const result = await forkApi.pause(transfer.downloadAsync())
    downloadProgress.cancel()
    if (!result) throw new TaskAbortError("download-cleared")
    // An error page of the server is a finished download too.
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`the server answered with error ${result.status}`)
    }

    // Extraction isn't interrupted, since its files would be deleted while it
    // wrote them; a cancellation takes effect once it is done.
    logger.debug(`Extracting archive for ${bookUuid} (${format})`)
    const extractedDirectory = new Directory(localExtractedUri)
    if (extractedDirectory.exists) {
      extractedDirectory.delete()
    }
    extractedDirectory.create({ idempotent: true, intermediates: true })
    await extractArchive(localBookArchiveUri, extractedDirectory.uri)
    throwIfCancelled()
    archiveFile.delete()

    let metadata
    if (format === "audiobook") {
      logger.debug(`Reading audiobook manifest for ${bookUuid} (${format})`)
      const manifestFile = new File(
        extractedDirectory,
        "manifest.audiobook-manifest",
      )
      const manifest = JSON.parse(await manifestFile.text()) as ReadiumManifest
      metadata = {
        manifest: JSON.stringify(manifest) as unknown as ReadiumManifest,
      }
    } else {
      logger.debug(`Reading EPUB manifest`)
      const epubManifest = await openPublication(bookUuid, localExtractedUri)
      logger.debug(`Building audiobook manifest`)
      const audioManifest = await buildAudiobookManifest(bookUuid)

      if (format === "readaloud" && !audioManifest.readingOrder.length) {
        // The audio tracks are derived from the media overlays, so an empty
        // reading order means they were never parsed. Caching that would leave
        // the book readable with dead audio, so fail the download instead.
        throw new Error(`Readaloud for book ${bookUuid} has no audio tracks`)
      }

      logger.debug("Retrieving overlay clips")
      const clips = await Storyteller.getOverlayClips(bookUuid)
      logger.debug("Retrieving positions")
      const positions = await getPositions(bookUuid)

      metadata = {
        ...(format === "ebook"
          ? {
              manifest: JSON.stringify(
                epubManifest,
              ) as unknown as ReadiumManifest,
            }
          : {
              epubManifest: JSON.stringify(
                epubManifest,
              ) as unknown as ReadiumManifest,
              audioManifest: JSON.stringify(
                audioManifest,
              ) as unknown as ReadiumManifest,
              clips: JSON.stringify(clips) as unknown as ReadiumClip[],
            }),
        positions: JSON.stringify(positions) as unknown as ReadiumLocator[],
      }

      if (!book.position && positions[0]) {
        logger.debug(`No local position for book, starting at beginning`)
        await db
          .insertInto("position")
          .values({
            uuid: randomUUID(),
            bookUuid,
            locator: JSON.stringify(positions[0]) as unknown as ReadiumLocator,
            // The later of two places wins, and nobody read to this one: with the time of now
            // the phone overwrote the place on another device that it had not heard of yet.
            timestamp: 0,
          })
          // A sync can have brought the place on another phone in the meantime.
          .onConflict((oc) => oc.column("bookUuid").doNothing())
          .execute()
      }
    }
    throwIfCancelled()

    // Only if it is still downloading: a cancellation clears the status and
    // the files, and this must not bring them back.
    const { numUpdatedRows } = await db
      .updateTable(format)
      .set({
        ...metadata,
        downloadProgress: 100,
        downloadStatus: "DOWNLOADED",
      })
      .where("bookUuid", "=", bookUuid)
      .where("downloadStatus", "=", "DOWNLOADING")
      .executeTakeFirst()
    if (!numUpdatedRows) throw new TaskAbortError("download-cleared")

    await rawDb.flushPendingReactiveQueries()

    updateCachedDownloadState({
      downloadStatus: "DOWNLOADED",
      downloadProgress: 100,
    })
    logger.debug(`Download complete for ${bookUuid} (${format})`)

    // The readaloud is downloaded now, so a failure here mustn't undo it.
    if (format === "readaloud") {
      logger.debug(`Removing standalone formats of ${bookUuid}`)
      try {
        for (const standaloneFormat of ["ebook", "audiobook"] as const) {
          await removeBookDownloads(bookUuid, standaloneFormat)
          await deleteLocalBookFiles(bookUuid, standaloneFormat)
        }
      } catch (e) {
        logger.error(`Failed to remove standalone formats of ${bookUuid}`)
        logger.error(describeError(e))
      }
    }
  } catch (e) {
    downloadProgress.cancel()

    // A failed or cancelled download leaves nothing behind. The files go first:
    // on a full phone there is no room to save anything before that.
    try {
      await deleteLocalBookFiles(bookUuid, format)
    } catch (e) {
      logger.error(`Failed to delete files for ${bookUuid} (${format})`)
      logger.error(describeError(e))
    }

    if (forkApi.signal.aborted || e instanceof TaskAbortError) {
      logger.debug(`Download cancelled for ${bookUuid} (${format})`)
      return
    }

    logger.error(`Failed to download ${format} for ${bookUuid}`)
    logger.error(describeError(e))

    try {
      const { numUpdatedRows } = await db
        .updateTable(format)
        .set({ downloadStatus: "ERROR" })
        .where("bookUuid", "=", bookUuid)
        .where("downloadStatus", "=", "DOWNLOADING")
        .executeTakeFirst()
      // It failed because its book was removed, so there is nothing to say.
      if (!numUpdatedRows) return
      await rawDb.flushPendingReactiveQueries()
    } catch (e) {
      queue.stuck = true
      logger.error(`Failed to mark download as failed`)
      logger.error(describeError(e))
    }
    updateCachedDownloadState({ downloadStatus: "ERROR" })

    dispatch(
      transferFeedbackSlice.actions.bookTransferFailed(
        `Failed to download ${format}: ${describeError(e)}`,
      ),
    )
  } finally {
    // The fork aborts its signal when it completes, too.
    forkApi.signal.removeEventListener("abort", onCancel)

    deactivateKeepAwake(keepAwakeTag).catch((e: unknown) => {
      logger.error(describeError(e))
    })

    dispatch(localApi.util.invalidateTags([{ type: "Books", id: bookUuid }]))
  }
}
