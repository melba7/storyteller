import { AppState } from "react-native"

import { getDownloadedPositions } from "@/database/positions"
import { getDirtyStatuses, setBookStatusClean } from "@/database/statuses"
import * as places from "@/lofi/tellPlaces" // LOFI-FORK
import { logger } from "@/logger"
import { areLocatorsEqual } from "@/modules/readium"
import { serverPositionUpdated } from "@/store/actions"
import { type AppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { serverApi } from "@/store/serverApi"

import { booksAreComing } from "./listBooksListener" // LOFI-FORK
import { startAppListening } from "./listenerMiddleware"

export async function syncPositions(dispatch: AppDispatch) {
  logger.debug("Syncing positions with server")

  // LOFI-FORK: only what changed, the last one first, and all of them once a minute (see FORK.md)
  const positions = await places.placesToTell(await getDownloadedPositions())

  for (const position of positions) {
    const { bookUuid, timestamp, locator, serverUuid } = position
    // LOFI-FORK: the server of this one gives no answer, or nobody has read the book yet
    if (await places.placeIsNotSent(position, dispatch)) continue

    try {
      logger.debug(`Calling updatePosition`)
      logger.debug({ bookUuid, timestamp, locator })

      await dispatch(
        serverApi.endpoints.updatePosition.initiate(
          { bookUuid, serverUuid: serverUuid!, timestamp, locator },
          { track: false },
        ),
      ).unwrap()

      logger.debug("Wrote position to server")
      places.placeIsKnown(bookUuid, timestamp) // LOFI-FORK
    } catch (e) {
      places.notAnswered(serverUuid, e) // LOFI-FORK
      if (
        typeof e === "object" &&
        e !== null &&
        "status" in e &&
        e.status === 409
      ) {
        try {
          logger.debug(
            "Position conflict, attempting to sync newer position from server",
          )
          const { locator: serverLocator, timestamp: serverTimestamp } =
            await dispatch(
              serverApi.endpoints.getPosition.initiate(
                {
                  bookUuid,
                  serverUuid: serverUuid!,
                },
                { forceRefetch: true, subscribe: false },
              ),
            ).unwrap()
          places.placeIsKnown(bookUuid, serverTimestamp) // LOFI-FORK

          if (
            timestamp !== serverTimestamp ||
            !areLocatorsEqual(locator, serverLocator)
          ) {
            logger.debug(
              "Server position is different from local position, updating local position",
            )
            dispatch(
              serverPositionUpdated({
                bookUuid,
                locator: serverLocator,
                timestamp: serverTimestamp,
              }),
            )
          } else {
            logger.debug("Ignoring server update, equal to local position")
            logger.debug(serverLocator)
          }
        } catch (getError) {
          logger.debug(`Failed to get new position`)
          logger.debug(getError)
          // Ignore any errors here; we'll retry again at the next interval anyway
        }
      } else {
        logger.debug(`Failed to call updatePosition`)
        logger.debug(e)
      }
    }
  }

  const statuses = await getDirtyStatuses()

  for (const status of statuses) {
    // LOFI-FORK: the book was read with all it has, every three seconds one from Files too
    const book = { uuid: status.bookUuid, serverUuid: status.serverUuid }

    if (!book.serverUuid || places.isSilent(book.serverUuid)) {
      continue
    }

    // LOFI-FORK: it is sent in three seconds, once the list is written down (see FORK.md)
    if (booksAreComing(book.serverUuid, dispatch)) continue

    try {
      const serverStatuses = await dispatch(
        serverApi.endpoints.listStatuses.initiate(
          { serverUuid: book.serverUuid },
          { forceRefetch: false, subscribe: false },
        ),
      ).unwrap()

      const serverStatus = serverStatuses.find((s) => status.name === s.name)
      if (!serverStatus) continue

      await dispatch(
        serverApi.endpoints.updateStatus.initiate(
          {
            bookUuid: book.uuid,
            serverUuid: book.serverUuid,
            statusUuid: serverStatus.uuid,
          },
          { track: false },
        ),
      ).unwrap()

      // LOFI-FORK: a list that was asked for meanwhile may bring the old one back, so it is sent
      // again then. Only this status counts as sent: another may have been chosen since
      if (booksAreComing(book.serverUuid, dispatch)) continue
      await setBookStatusClean(book.uuid, status.uuid)
    } catch (e) {
      places.notAnswered(book.serverUuid, e) // LOFI-FORK
      logger.debug(`Failed to call updateStatus`)
      logger.debug(e)
    }
  }
}

startAppListening({
  predicate: () => true,
  effect: async (_, listenerApi) => {
    listenerApi.unsubscribe()

    const { result } = listenerApi.fork(async (forkApi) => {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (AppState.currentState === "active") {
          // LOFI-FORK: one failed read of the database ended the loop until the next start
          await syncPositions(listenerApi.dispatch).catch((error: unknown) => {
            logger.error("Places and statuses were not sent")
            logger.error(error)
          })
        }

        await forkApi.delay(3_000)
      }
    })

    await result
  },
})

startAppListening({
  matcher: localApi.endpoints.updateStatus.matchFulfilled,
  effect: async (_, listenerApi) => {
    await syncPositions(listenerApi.dispatch)
  },
})
