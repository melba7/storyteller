// LOFI-FORK: the podcast player's sleep timer (see FORK.md).
import { router } from "expo-router"

import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { SleepLeft, SleepPanel } from "@/apple-look/player/SleepPanel"
import {
  SLEEP_SHEET_MINUTES,
  sleepClock,
  sleepSpoken,
} from "@/apple-look/sleepChoices"
import { SLEEP_SHAKE_HINT, minutesLabel } from "@/modules/podcasts/sleepTimer"

import { usePlayerSleep, useSleepLeft } from "./usePlayerSleep"
import { useSleepTimer } from "./useSleepTimer"

/**
 * The sleep timer with any number of minutes, on a sheet over the player. A choice closes it. `other`
 * opens it with the field for one's own number.
 */
export function SleepTimerSheet({ other }: { other: boolean }) {
  const {
    on,
    ends,
    minutes: chosen,
    chooseEnd,
    startMinutes,
    addMinutes,
    turnOff,
  } = usePlayerSleep()
  function done(action: () => void) {
    action()
    router.back()
  }
  return (
    <HalfSheet title="Sleep Timer">
      <SleepPanel
        left={on ? <TimeLeft /> : null}
        ends={ends}
        minutes={SLEEP_SHEET_MINUTES.map((minutes) => ({
          id: String(minutes),
          title: String(minutes),
          label: minutesLabel(minutes),
          chosen: chosen === minutes,
        }))}
        other={other}
        onChoose={(id) =>
          done(() =>
            ends.some((end) => end.id === id)
              ? chooseEnd(id)
              : startMinutes(Number(id)),
          )
        }
        onOwn={(minutes) => done(() => startMinutes(minutes))}
        onAdd={addMinutes && (() => done(addMinutes))}
        onOff={() => done(turnOff)}
        hint={`${SLEEP_SHAKE_HINT} while it counts down.`}
      />
    </HalfSheet>
  )
}

/** Apart, so that only these figures draw each second. */
function TimeLeft() {
  const left = useSleepLeft(useSleepTimer())
  if (left === null) return null
  return (
    <SleepLeft time={sleepClock(left)} spoken={`${sleepSpoken(left)} left`} />
  )
}
