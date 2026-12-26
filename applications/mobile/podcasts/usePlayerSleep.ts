// LOFI-FORK: the sleep timer of the podcast that plays, with its menu (see FORK.md).
import { router } from "expo-router"

import { type SideLook } from "@/apple-look/player/sideMenu"
import { chooseSleep, sleepEntries } from "@/apple-look/player/sleepMenu"
import type { SleepTimerState } from "@/modules/podcasts/index"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { sleepWords } from "@/modules/podcasts/playerLook"
import { pushOnce } from "@/modules/podcasts/routes"
import { sleepSecondsLeft } from "@/modules/podcasts/sleepTimer"

import { useChapters } from "./useChapters"
import { sleepTimer, useNow, useSleepTimer } from "./useSleepTimer"

// The minutes last chosen here and when they end. Swift only says when the countdown ends, so a
// choice is lit while that still matches: not after "Add 5 Minutes" or a timer started elsewhere.
let asked: { minutes: number; endsAt: number } | null = null

function startMinutes(minutes: number) {
  asked = { minutes, endsAt: Date.now() + minutes * 60_000 }
  sleepTimer.startMinutes(minutes)
}

function minutesChosen(state: SleepTimerState): number | null {
  return state.kind === "countdown" &&
    asked !== null &&
    Math.abs(state.endsAt - asked.endsAt) < 5000
    ? asked.minutes
    : null
}

const CHAPTER = "chapter"

/** What can be chosen, what is, and how to choose. It does not draw while the time runs. */
export function usePlayerSleep() {
  const state = useSleepTimer()
  const episodeId = usePlayerValue((v) => v.episode?.id ?? "")
  const hasChapters = useChapters(episodeId).length > 0
  return {
    on: state.kind !== "none",
    ends: [
      ...(hasChapters
        ? [
            {
              id: CHAPTER,
              title: "End of Chapter",
              chosen: state.kind === "endOfChapter",
            },
          ]
        : []),
      {
        id: "episode",
        title: "End of Episode",
        chosen: state.kind === "endOfEpisode",
      },
    ],
    /** The minutes that were chosen, while they count down. */
    minutes: minutesChosen(state),
    chooseEnd: (id: string) => {
      if (id === CHAPTER) sleepTimer.endOfChapter()
      else sleepTimer.endOfEpisode()
    },
    startMinutes,
    /** Undefined unless minutes count down. */
    addMinutes:
      state.kind === "countdown" ? sleepTimer.addFiveMinutes : undefined,
    turnOff: sleepTimer.cancel,
  }
}

/** The time that is left. It is read from the player, so without a timer nothing draws on a tick. */
export function useSleepLeft(state: SleepTimerState): number | null {
  const now = useNow(state.kind === "countdown")
  return usePlayerValue((v) =>
    sleepSecondsLeft(state, now, v.position, v.duration, v.rate),
  )
}

/**
 * What the button of the sleep timer says, in the player and in the long mini player, and its menu.
 * It draws each second while a timer runs.
 */
export function useSleepMenu(): SideLook {
  const state = useSleepTimer()
  const { text, accessibilityLabel } = sleepWords(useSleepLeft(state), state)
  const sleep = usePlayerSleep()
  return {
    text,
    label: accessibilityLabel,
    entries: JSON.stringify(
      sleepEntries({ ...sleep, adds: sleep.addMinutes !== undefined }),
    ),
    onSelect: (id) => {
      chooseSleep(id, {
        off: sleep.turnOff,
        add: () => sleep.addMinutes?.(),
        end: sleep.chooseEnd,
        minutes: sleep.startMinutes,
        other: () => pushOnce(router, "/podcasts/sleep?other=yes"),
      })
    },
  }
}
