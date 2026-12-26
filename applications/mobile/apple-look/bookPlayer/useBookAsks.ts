// LOFI-FORK: the books' play, pause and skips, which show at the tap (see FORK.md).
import { isAnyOf } from "@reduxjs/toolkit"
import { useSyncExternalStore } from "react"
import { useStore } from "react-redux"

import { Storyteller } from "@/modules/readium"
import { type RootState, useAppSelector } from "@/store/appState"
import { startAppListening } from "@/store/listeners/listenerMiddleware"
import {
  getCurrentTrackDuration,
  getIsPlaying,
  getPosition,
} from "@/store/selectors/bookshelfSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"

import { createBookAsks } from "./bookAsks"

const {
  audioPositionChanged,
  bookOpened,
  isPlayingChanged,
  miniPlayerWidgetSwiped,
} = bookshelfSlice.actions

export const bookAsks = createBookAsks(Storyteller)

// After the store has it, so that the button does not turn back for a moment in between.
startAppListening({
  actionCreator: isPlayingChanged,
  effect: ({ payload }) => bookAsks.told(payload.isPlaying),
})
startAppListening({
  matcher: isAnyOf(bookOpened, miniPlayerWidgetSwiped),
  effect: () => bookAsks.forget(),
})

/** What the play button of the open book shows: what was asked for, else what the player does. */
export function useShownPlaying(): boolean {
  const isPlaying = useAppSelector(getIsPlaying)
  return useSyncExternalStore(bookAsks.subscribe, bookAsks.get) ?? isPlaying
}

/** Back and forward. The time moves at the tap; past an end of this file the player says where. */
export function useBookSkip() {
  const store = useStore<RootState>()
  return (seconds: number) => {
    const state = store.getState()
    const position = getPosition(state) + seconds
    if (position >= 0 && position < getCurrentTrackDuration(state))
      store.dispatch(audioPositionChanged({ position }))
    bookAsks.skip(seconds)
  }
}
