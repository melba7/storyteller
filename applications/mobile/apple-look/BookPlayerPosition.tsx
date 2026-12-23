// LOFI-FORK: the Books player's bar and times, apart so only they draw at each tick (see FORK.md).
import { useLayoutEffect, useRef, useState } from "react"

import { playerPositionSeeked } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  formatTime,
  getCurrentTrackDuration,
  getHumanFormattedRemainingTime,
  getPlaybackRate,
  getPosition,
} from "@/store/selectors/bookshelfSelectors"

import { BookPlayerScrubber } from "./BookPlayerDetails"

export function BookPlayerPosition({
  washed,
  ready,
  locator,
}: {
  washed: boolean
  ready: boolean
  /** The book's saved place: when it changes the bar returns to the player's position. */
  locator: unknown
}) {
  const dispatch = useAppDispatch()
  const duration = useAppSelector(getCurrentTrackDuration)
  const position = useAppSelector(getPosition)
  const remainingTime = useAppSelector(getHumanFormattedRemainingTime)
  const rate = useAppSelector(getPlaybackRate)
  const panning = useRef(false)
  const [eagerProgress, setEagerProgress] = useState(position)

  useLayoutEffect(() => {
    if (!panning.current) {
      setEagerProgress(position)
    }
  }, [position, locator])

  return (
    <BookPlayerScrubber
      washed={washed}
      ready={ready}
      duration={duration}
      progress={eagerProgress}
      gone={formatTime(eagerProgress, rate)}
      left={remainingTime}
      rest={"-" + formatTime(duration - eagerProgress, rate)}
      onSeek={(newProgress) => {
        setEagerProgress(newProgress)
        dispatch(playerPositionSeeked({ progress: newProgress }))
      }}
      onPanStart={() => {
        panning.current = true
      }}
      onPanStop={() => {
        panning.current = false
      }}
    />
  )
}
