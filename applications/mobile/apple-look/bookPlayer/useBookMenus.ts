// LOFI-FORK: the speed and the sleep timer of a book, with their menus (see FORK.md).
import { type SideLook } from "@/apple-look/player/sideMenu"
import { chooseSleep, sleepEntries } from "@/apple-look/player/sleepMenu"
import { chooseSpeed, speedEntries } from "@/apple-look/player/speedMenu"
import { speedWord } from "@/apple-look/player/speedSteps"
import {
  openOtherSleep,
  useBookSleep,
  useBookSleepWords,
} from "@/lofi/useBookSleep"
import { BOOK_SPEEDS, openBookSpeed, useBookSpeed } from "@/lofi/useBookSpeed"
import { SLEEP_EXTRA_MINUTES } from "@/modules/podcasts/sleepTimer"
import { type UUID } from "@/uuid"

/**
 * What the button of the speed says, in the player and in the long mini player, and its menu. The
 * speed for reading along is on the sheet behind "Other Speed…".
 */
export function useBookSpeedMenu(uuid: UUID): SideLook {
  const { speeds, setSpeed } = useBookSpeed(uuid)
  const speed = speeds.listening
  return {
    text: speedWord(speed),
    label: `Playback speed, ${speed} times`,
    entries: JSON.stringify(
      speedEntries({ usual: BOOK_SPEEDS.presets, present: speed, only: null }),
    ),
    onSelect: (id) => {
      chooseSpeed(id, {
        change: (next) => setSpeed("listening", next),
        only: () => {},
        other: () => openBookSpeed(uuid),
      })
    },
  }
}

/** The same for the sleep timer. It draws each second while a timer runs. */
export function useBookSleepMenu(): SideLook {
  const words = useBookSleepWords()
  const sleep = useBookSleep()
  return {
    ...words,
    entries: JSON.stringify(
      sleepEntries({
        on: sleep.on,
        adds: sleep.addMinutes !== undefined,
        ends: sleep.ends,
        minutes: sleep.running,
      }),
    ),
    onSelect: (id) => {
      chooseSleep(id, {
        off: sleep.turnOff,
        add: () => sleep.addMinutes?.(SLEEP_EXTRA_MINUTES),
        end: sleep.choose,
        minutes: sleep.startMinutes,
        other: openOtherSleep,
      })
    },
  }
}
