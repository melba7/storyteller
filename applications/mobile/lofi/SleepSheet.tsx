// LOFI-FORK: the sheet with a book's sleep timer (see FORK.md).
import { router } from "expo-router"

import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { SleepLeft, SleepPanel } from "@/apple-look/player/SleepPanel"
import { sleepClock, sleepSpoken } from "@/apple-look/sleepChoices"
import { Podcasts } from "@/modules/podcasts/index"
import { SLEEP_SHAKE_HINT } from "@/modules/podcasts/sleepTimer"

import { useBookSleep, useBookSleepLeft } from "./useBookSleep"

export function SleepSheet() {
  const { on, atChapterEnd, ends, minutes, choose, turnOff } = useBookSleep()
  // The end of the chapter does not move for a shake, and only the iOS app hears one.
  const hint = Podcasts && !atChapterEnd ? SLEEP_SHAKE_HINT : undefined
  return (
    <HalfSheet title="Sleep Timer">
      <SleepPanel
        left={on ? <TimeLeft /> : null}
        ends={ends}
        minutes={minutes}
        onChoose={(id) => {
          choose(id)
          router.back()
        }}
        onOff={() => {
          turnOff()
          router.back()
        }}
        hint={hint}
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
