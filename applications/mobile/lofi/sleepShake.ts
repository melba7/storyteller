// LOFI-FORK: a shake of the phone adds five minutes to a book's sleep timer, also when it has just
// run out and the book has stopped (see FORK.md). readerFollow.ts loads this file for its
// listeners. The podcast player does the same in Swift (PodcastPlayer+Sleep.swift), and
// ShakeWatcher.swift watches the phone's movement for both.
import { type ListenerEffectAPI } from "@reduxjs/toolkit"

import { logger } from "@/logger"
import { Podcasts } from "@/modules/podcasts/index"
import { SLEEP_EXTRA_MINUTES } from "@/modules/podcasts/sleepTimer"
import { Storyteller } from "@/modules/readium"
import { type AppDispatch, type RootState } from "@/store/appState"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import { getIsPlaying } from "@/store/selectors/bookshelfSelectors"
import {
  type SleepTimerState,
  sleepTimerSlice,
} from "@/store/slices/sleepTimerSlice"

export const SHAKE_MS = SLEEP_EXTRA_MINUTES * 60 * 1000

/** What the phone's movement is watched for: a timer that runs, one that has just ended, or none. */
function watchFor(timer: SleepTimerState): "running" | "ended" | "off" {
  if (timer.status === "running" || timer.status === "off") return timer.status
  return "ended"
}

function reportFailure(error: unknown) {
  logger.error("The shake for the sleep timer did not work")
  logger.error(error)
}

type Store = Pick<
  ListenerEffectAPI<RootState, AppDispatch>,
  "dispatch" | "getState"
>

function addTime({ dispatch, getState }: Store) {
  const timer = getState().sleepTimer
  if (timer.status === "off") return
  const now = Date.now()
  const { duration } = timer
  if (timer.status === "running") {
    const deadline = Math.max(timer.deadline, now) + SHAKE_MS
    dispatch(sleepTimerSlice.actions.started({ deadline, duration }))
    return
  }
  // It has run out. A book that was started again since then by hand plays without a timer.
  if (getIsPlaying(getState())) return
  const deadline = now + SHAKE_MS
  dispatch(sleepTimerSlice.actions.started({ deadline, duration }))
  Storyteller.play().catch(reportFailure)
}

let store: Store | null = null

if (Podcasts !== null) {
  const phone = Podcasts
  phone.addListener("onShake", () => {
    if (store) addTime(store)
  })
  startAppListening({
    predicate: (_, current, previous) =>
      watchFor(current.sleepTimer) !== watchFor(previous.sleepTimer),
    effect: (_, listenerApi) => {
      store = listenerApi
      phone
        .watchBookShakes(watchFor(listenerApi.getState().sleepTimer))
        .catch(reportFailure)
    },
  })
}
