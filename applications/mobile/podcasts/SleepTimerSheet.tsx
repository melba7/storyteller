// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Moon } from "lucide-react-native"
import { type RefObject, useRef, useState } from "react"
import {
  Modal,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  TextInput,
  View,
} from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"

import { Text } from "@/components/ui/text"
import type { SleepTimerState } from "@/modules/podcasts/index"
import { ALL_ORIENTATIONS } from "@/modules/podcasts/playerFrame"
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

import { ChoiceChip } from "./ChoiceChip"
import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"
import { useSheet } from "./playerSheetContext"
import { useBigWords } from "./useBigWords"
import { useChapters } from "./useChapters"
import { sleepTimer, useNow, useSleepTimer } from "./useSleepTimer"

// The minutes last chosen here and when they end. Swift only says when the countdown ends, so a
// chip is lit while that still matches: not after "Add 5 minutes" or a timer started elsewhere.
let asked: { minutes: number; endsAt: number } | null = null

function start(minutes: number) {
  asked = { minutes, endsAt: Date.now() + minutes * 60_000 }
  sleepTimer.startMinutes(minutes)
}

/**
 * The sleep timer button of the transport row: a moon, with the minutes left under it while a
 * timer runs. It opens the sleep timer choices.
 */
export function SleepTimerButton({ width }: { width: number }) {
  const sheet = useSheet()
  const state = useSleepTimer()
  const episodeId = usePlayerValue((v) => v.episode?.id ?? "")
  const chapters = useChapters(episodeId)
  const [open, setOpen] = useState(false)
  const choices = useRef<ScrollViewInstance>(null)
  const now = useNow(state.kind === "countdown")
  // The time left is read from the player, so a timer that is not running draws nothing on a tick.
  const left = usePlayerValue((v) =>
    sleepSecondsLeft(state, now, v.position, v.duration, v.rate),
  )
  const words = sleepWords(left, state)

  return (
    <>
      <PressableScale
        haptic="pick"
        accessibilityRole="button"
        accessibilityLabel={words.accessibilityLabel}
        onPress={() => setOpen(true)}
      >
        <View className="h-12 items-center justify-center" style={{ width }}>
          <SFIcon
            name="moon.zzz"
            size={words.text === undefined ? 24 : 18}
            color={words.text === undefined ? sheet.tint : sheet.ink}
            fallback={Moon}
          />
          {words.text === undefined ? null : (
            <Text
              className="text-xs font-bold"
              style={{ color: sheet.ink, fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              adjustsFontSizeToFit
            >
              {words.text}
            </Text>
          )}
        </View>
      </PressableScale>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        supportedOrientations={ALL_ORIENTATIONS}
        // On a phone on its side the list was cut between two rows, as if it ended there.
        onShow={() => choices.current?.flashScrollIndicators()}
        onRequestClose={() => setOpen(false)}
      >
        <SleepSheet
          state={state}
          choices={choices}
          hasChapters={chapters.length > 0}
          onClose={() => setOpen(false)}
        />
      </Modal>
    </>
  )
}

function SleepSheet({
  state,
  choices,
  hasChapters,
  onClose,
}: {
  state: SleepTimerState
  choices: RefObject<ScrollViewInstance | null>
  hasChapters: boolean
  onClose: () => void
}) {
  const [typed, setTyped] = useState("")
  const bigWords = useBigWords()
  // The sheet itself goes up with the number pad: it is short enough to lie wholly behind it, and
  // scrolling inside it never brought the field into sight.
  const keyboard = useKeyboardState((s) => (s.isVisible ? s.height : 0))
  const custom = parseCustomMinutes(typed)

  const chosenMinutes =
    state.kind === "countdown" &&
    asked !== null &&
    Math.abs(state.endsAt - asked.endsAt) < 5000
      ? asked.minutes
      : null

  function choose(action: () => void) {
    action()
    onClose()
  }

  return (
    <View className="flex-1 justify-end" style={{ paddingBottom: keyboard }}>
      <Pressable
        className="absolute inset-0 bg-black/50"
        accessibilityRole="button"
        accessibilityLabel="Close the sleep timer"
        onPress={onClose}
      />
      {/* The number pad has round corners, and the player showed in them. */}
      <View
        className="bg-background absolute inset-x-0 bottom-0"
        style={{ height: keyboard }}
      />
      {/* Never the whole height: on its side, or with large text, nothing was left above the sheet to
          tap, and the only way out was to start a timer. */}
      <View
        className={`bg-background px-safe-or-6 max-h-[85%] rounded-t-3xl pt-5 ${
          keyboard > 0 ? "pb-3" : "pb-safe-offset-3"
        }`}
      >
        <Text className="text-lg font-semibold">Sleep timer</Text>
        <Text className="text-muted-foreground pt-0.5 pb-2 text-sm">
          {`${SLEEP_SHAKE_HINT} while it counts down.`}
        </Text>
        {/* The choices scroll when the window is short (landscape, large text). The field for one's
            own time stays under them, outside the scroll, so it is always in sight. */}
        <ScrollView
          ref={choices}
          className="shrink"
          contentContainerClassName="flex-row flex-wrap gap-2"
          keyboardShouldPersistTaps="handled"
        >
          {SLEEP_PRESET_MINUTES.map((minutes) => (
            <ChoiceChip
              key={minutes}
              className={bigWords ? "grow basis-[45%]" : "grow basis-[30%]"}
              label={minutesLabel(minutes)}
              chosen={chosenMinutes === minutes}
              onPress={() => choose(() => start(minutes))}
            />
          ))}
          {hasChapters ? (
            <ChoiceChip
              className="grow basis-[45%]"
              label="End of chapter"
              chosen={state.kind === "endOfChapter"}
              onPress={() => choose(sleepTimer.endOfChapter)}
            />
          ) : null}
          <ChoiceChip
            className="grow basis-[45%]"
            label="End of episode"
            chosen={state.kind === "endOfEpisode"}
            onPress={() => choose(sleepTimer.endOfEpisode)}
          />
          {state.kind === "countdown" ? (
            <ChoiceChip
              className="w-full"
              label={`Add ${SLEEP_EXTRA_MINUTES} minutes`}
              onPress={() => choose(sleepTimer.addFiveMinutes)}
            />
          ) : null}
          {state.kind !== "none" ? (
            <ChoiceChip
              className="w-full"
              label="Turn off the timer"
              destructive
              onPress={() => choose(sleepTimer.cancel)}
            />
          ) : null}
        </ScrollView>
        <View className="flex-row items-center gap-3 pt-3">
          <TextInput
            className="border-border text-foreground min-h-11 flex-1 rounded-xl border px-3 py-2"
            maxFontSizeMultiplier={1.5}
            placeholder="Your own time, in minutes"
            keyboardType="number-pad"
            value={typed}
            onChangeText={setTyped}
            maxLength={4}
            accessibilityLabel="Your own time in minutes, 1 to 720"
          />
          <PressableScale
            haptic="pick"
            accessibilityRole="button"
            accessibilityLabel="Start with your own time"
            accessibilityState={{ disabled: custom === null }}
            disabled={custom === null}
            onPress={() => custom !== null && choose(() => start(custom))}
          >
            <View
              className={`min-h-11 justify-center rounded-xl px-5 ${
                custom === null ? "bg-secondary" : "bg-primary"
              }`}
            >
              <Text
                maxFontSizeMultiplier={1.5}
                className={
                  custom === null
                    ? "text-muted-foreground"
                    : "text-primary-foreground"
                }
              >
                Start
              </Text>
            </View>
          </PressableScale>
        </View>
      </View>
    </View>
  )
}
