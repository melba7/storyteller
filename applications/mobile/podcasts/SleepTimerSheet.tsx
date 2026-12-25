// LOFI-FORK: the podcast player's sleep timer (see FORK.md).
import { router } from "expo-router"
import { useState } from "react"
import { TextInput, View } from "react-native"

import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { SheetChip } from "@/apple-look/player/SheetChip"
import { SleepLeft, SleepPanel } from "@/apple-look/player/SleepPanel"
import { sleepClock, sleepSpoken } from "@/apple-look/sleepChoices"
import type { SleepTimerState } from "@/modules/podcasts/index"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { sleepWords } from "@/modules/podcasts/playerLook"
import {
  SLEEP_EXTRA_MINUTES,
  SLEEP_PRESET_MINUTES,
  SLEEP_SHAKE_HINT,
  minutesLabel,
  parseCustomMinutes,
  sleepSecondsLeft,
} from "@/modules/podcasts/sleepTimer"

import { useChapters } from "./useChapters"
import { sleepTimer, useNow, useSleepTimer } from "./useSleepTimer"

// The minutes last chosen here and when they end. Swift only says when the countdown ends, so a
// chip is lit while that still matches: not after "Add 5 Minutes" or a timer started elsewhere.
let asked: { minutes: number; endsAt: number } | null = null

function start(minutes: number) {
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

/** The time that is left. It is read from the player, so without a timer nothing draws on a tick. */
function useSleepLeft(state: SleepTimerState): number | null {
  const now = useNow(state.kind === "countdown")
  return usePlayerValue((v) =>
    sleepSecondsLeft(state, now, v.position, v.duration, v.rate),
  )
}

/** What the sleep button says: the minutes left while a timer runs, and VoiceOver's words. */
export function useSleepWords(): { accessibilityLabel: string; text?: string } {
  const state = useSleepTimer()
  return sleepWords(useSleepLeft(state), state)
}

/** The sleep timer's choices, on a sheet over the player. A choice closes it. */
export function SleepTimerSheet() {
  const state = useSleepTimer()
  const episodeId = usePlayerValue((v) => v.episode?.id ?? "")
  const hasChapters = useChapters(episodeId).length > 0
  const chosen = minutesChosen(state)
  const ends = [
    ...(hasChapters
      ? [
          {
            id: "chapter",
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
  ]
  function choose(action: () => void) {
    action()
    router.back()
  }
  return (
    <HalfSheet title="Sleep Timer">
      <SleepPanel
        left={state.kind === "none" ? null : <TimeLeft state={state} />}
        ends={ends}
        minutes={SLEEP_PRESET_MINUTES.map((minutes) => ({
          id: String(minutes),
          title: String(minutes),
          label: minutesLabel(minutes),
          chosen: chosen === minutes,
        }))}
        onChoose={(id) =>
          choose(
            id === "chapter"
              ? sleepTimer.endOfChapter
              : id === "episode"
                ? sleepTimer.endOfEpisode
                : () => start(Number(id)),
          )
        }
        onOff={() => choose(sleepTimer.cancel)}
        hint={`${SLEEP_SHAKE_HINT} while it counts down.`}
      >
        <OwnMinutes onStart={(minutes) => choose(() => start(minutes))} />
        {state.kind === "countdown" ? (
          <View className="flex-row">
            <SheetChip
              title={`Add ${SLEEP_EXTRA_MINUTES} Minutes`}
              label={`Add ${SLEEP_EXTRA_MINUTES} minutes`}
              onPress={() => choose(sleepTimer.addFiveMinutes)}
            />
          </View>
        ) : null}
      </SleepPanel>
    </HalfSheet>
  )
}

/** Apart, so that only these figures draw each second. */
function TimeLeft({ state }: { state: SleepTimerState }) {
  const left = useSleepLeft(state)
  if (left === null) return null
  return (
    <SleepLeft time={sleepClock(left)} spoken={`${sleepSpoken(left)} left`} />
  )
}

/** Any number of minutes up to twelve hours. */
function OwnMinutes({ onStart }: { onStart: (minutes: number) => void }) {
  const [typed, setTyped] = useState("")
  const minutes = parseCustomMinutes(typed)
  return (
    <View className="flex-row gap-2">
      <TextInput
        className="bg-sheet-group text-foreground placeholder:text-muted-foreground min-h-11 flex-[2] rounded-full px-4 text-[15.2px]"
        maxFontSizeMultiplier={1.3}
        placeholder="Your own minutes"
        keyboardType="number-pad"
        value={typed}
        onChangeText={setTyped}
        maxLength={4}
        accessibilityLabel="Your own time in minutes, 1 to 720"
      />
      <View
        className="flex-1 flex-row"
        style={{ opacity: minutes === null ? 0.4 : 1 }}
        pointerEvents={minutes === null ? "none" : "auto"}
      >
        <SheetChip
          title="Start"
          label="Start with your own time"
          chosen={minutes !== null}
          onPress={() => minutes !== null && onStart(minutes)}
        />
      </View>
    </View>
  )
}
