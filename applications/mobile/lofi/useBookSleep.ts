// LOFI-FORK: the sleep timer of the book that plays, for the player and the reader (see FORK.md).
import { router } from "expo-router"
import { useEffect, useState } from "react"
import { useStore } from "react-redux"

import { fileStarts } from "@/apple-look/bookPlayer/bookChapters"
import {
  getAudioPlace,
  getPlayingChapters,
} from "@/apple-look/bookPlayer/playingBook"
import { bookSleepTimes, sleepSpoken } from "@/apple-look/sleepChoices"
import { useIsNotBackground } from "@/hooks/useIsNotBackground"
import { pushOnce } from "@/modules/podcasts/routes"
import {
  type RootState,
  useAppDispatch,
  useAppSelector,
} from "@/store/appState"
import { getPlaybackRate } from "@/store/selectors/bookshelfSelectors"
import { getSleepTimerDeadline } from "@/store/selectors/sleepTimerSelectors"
import { sleepTimerSlice } from "@/store/slices/sleepTimerSlice"

import {
  chapterSleepChosen,
  chapterSleepEnded,
  useChapterSleep,
} from "./chapterSleep"

/** Opens the sheet with the sleep timer. */
export function openSleep() {
  pushOnce(router, "/sleep")
}

/** The same from "Other Time…" of the button's menu: the field for one's own number is open. */
export function openOtherSleep() {
  pushOnce(router, "/sleep?other=yes")
}

const CHAPTER_END = "chapter-end"

/** What can be chosen, what is, and how to choose. It does not draw while the time runs. */
export function useBookSleep() {
  const dispatch = useAppDispatch()
  const store = useStore<RootState>()
  const chapter = useChapterSleep()
  const running = useAppSelector((state) =>
    state.sleepTimer.status === "running" ? state.sleepTimer.duration : null,
  )
  const hasChapters = useAppSelector(
    (state) => getPlayingChapters(state).length > 0,
  )
  const atChapterEnd = chapter !== null
  const times = bookSleepTimes(__DEV__)
  const start = (duration: number) => {
    const deadline = Date.now() + duration
    dispatch(sleepTimerSlice.actions.started({ deadline, duration }))
  }
  const count = running === null ? null : running / 60_000
  return {
    on: atChapterEnd || running !== null,
    /** The minutes that were chosen, while they count down. A test's seconds are none. */
    running: Number.isInteger(count) ? count : null,
    ends: hasChapters
      ? [{ id: CHAPTER_END, title: "End of Chapter", chosen: atChapterEnd }]
      : [],
    minutes: times.map(({ id, title, label, ms }) => ({
      id,
      title,
      label,
      chosen: ms === running,
    })),
    choose: (id: string) => {
      if (id === CHAPTER_END) dispatch(chapterSleepChosen())
      const duration = times.find((time) => time.id === id)?.ms
      if (duration !== undefined) start(duration)
    },
    startMinutes: (count: number) => start(count * 60_000),
    /** Undefined unless minutes count down. */
    addMinutes:
      running === null
        ? undefined
        : (count: number) => {
            const deadline = getSleepTimerDeadline(store.getState())
            if (deadline === null) return
            dispatch(
              sleepTimerSlice.actions.started({
                deadline: deadline + count * 60_000,
                duration: running,
              }),
            )
          },
    turnOff: () => {
      dispatch(chapterSleepEnded())
      dispatch(sleepTimerSlice.actions.cancelled())
    },
  }
}

/** The seconds until the book stops, or null without a timer. Draws once a second. */
export function useBookSleepLeft(): number | null {
  const awake = useIsNotBackground()
  const deadline = useAppSelector(getSleepTimerDeadline)
  const chapter = useChapterSleep()
  const chapterLeft = useAppSelector((state) => {
    if (chapter === null) return null
    const { file, position } = getAudioPlace(state)
    const now = (fileStarts(state.bookshelf.tracks)[file] ?? 0) + position
    return Math.max(0, Math.round((chapter.to - now) / getPlaybackRate(state)))
  })
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (deadline === null || !awake) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [deadline, awake])

  if (chapter !== null) return chapterLeft
  if (deadline === null) return null
  return Math.max(0, (deadline - now) / 1000)
}

/** What the button of the timer says: whole minutes, as in Podcasts. The sheet has the seconds. */
export function useBookSleepWords(): {
  text: string | undefined
  label: string
} {
  const left = useBookSleepLeft()
  return left === null
    ? { text: undefined, label: "Sleep timer" }
    : {
        text: `${Math.max(1, Math.ceil(left / 60))}m`,
        label: `Sleep timer, ${sleepSpoken(left)} left`,
      }
}
