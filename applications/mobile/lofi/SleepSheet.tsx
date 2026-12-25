// LOFI-FORK: the sheet with a book's sleep timer (see FORK.md).
import { router } from "expo-router"

import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { SleepLeft, SleepPanel } from "@/apple-look/player/SleepPanel"
import { sleepClock, sleepSpoken } from "@/apple-look/sleepChoices"
import { Podcasts } from "@/modules/podcasts/index"
import {
  SLEEP_EXTRA_MINUTES,
  SLEEP_SHAKE_HINT,
} from "@/modules/podcasts/sleepTimer"

import { useBookSleep, useBookSleepLeft } from "./useBookSleep"

/** `other` opens it with the field for a number of one's own. */
export function SleepSheet({ other }: { other: boolean }) {
  const { on, ends, minutes, choose, startMinutes, addMinutes, turnOff } =
    useBookSleep()
  /** A choice closes the sheet. */
  const done = (action: () => void) => {
    action()
    router.back()
  }
  return (
    <HalfSheet title="Sleep Timer">
      <SleepPanel
        left={on ? <TimeLeft /> : null}
        ends={ends}
        minutes={minutes}
        other={other}
        onChoose={(id) => done(() => choose(id))}
        onOwn={(count) => done(() => startMinutes(count))}
        onAdd={
          addMinutes && (() => done(() => addMinutes(SLEEP_EXTRA_MINUTES)))
        }
        onOff={() => done(turnOff)}
        // The end of the chapter does not move for a shake, and only the iOS app hears one.
        hint={
          Podcasts ? `${SLEEP_SHAKE_HINT} while it counts down.` : undefined
        }
      />
    </HalfSheet>
  )
}

/** Apart, so that only these figures draw each second. */
function TimeLeft() {
  const left = useBookSleepLeft()
  if (left === null) return null
  return (
    <SleepLeft time={sleepClock(left)} spoken={`${sleepSpoken(left)} left`} />
  )
}
