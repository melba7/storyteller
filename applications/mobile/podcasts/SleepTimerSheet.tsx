// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Moon } from "lucide-react-native"
import { useState } from "react"
import { Modal, Pressable, ScrollView, TextInput, View } from "react-native"

import { Text } from "@/components/ui/text"
import { ALL_ORIENTATIONS } from "@/modules/podcasts/playerFrame"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import {
  SLEEP_EXTRA_MINUTES,
  SLEEP_PRESET_MINUTES,
  SLEEP_SHAKE_HINT,
  minutesLabel,
  parseCustomMinutes,
  sleepButtonLabel,
  sleepButtonText,
  sleepSecondsLeft,
} from "@/modules/podcasts/sleepTimer"

import { SFIcon } from "./SFIcon"
import { useSheet } from "./playerSheetContext"
import { useChapters } from "./useChapters"
import { sleepTimer, useNow, useSleepTimer } from "./useSleepTimer"

/** The moon in the player's transport row: opens the sleep timer choices and shows the time left in its place. */
export function SleepTimerButton() {
  const sheet = useSheet()
  const state = useSleepTimer()
  const episodeId = usePlayerValue((v) => v.episode?.id ?? "")
  const chapters = useChapters(episodeId)
  const [open, setOpen] = useState(false)
  const now = useNow(state.kind === "countdown")
  // The time left is read from the player, so a timer that is not running draws nothing on a tick.
  const left = usePlayerValue((v) =>
    sleepSecondsLeft(state, now, v.position, v.duration, v.rate),
  )
  const text = sleepButtonText(left, state)

  return (
    <>
      <Pressable
        className="h-11 min-w-11 items-center justify-center rounded-full active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel={sleepButtonLabel(left, state)}
        onPress={() => setOpen(true)}
      >
        {text === "" ? (
          <SFIcon
            name="moon.zzz.fill"
            size={24}
            color={sheet.tint}
            fallback={Moon}
          />
        ) : (
          // The row has 44 to 48 points for this: "1:00:00" gets a little smaller to fit.
          <Text
            className="text-sm font-semibold"
            style={{ fontVariant: ["tabular-nums"], color: sheet.tint }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            adjustsFontSizeToFit
          >
            {text}
          </Text>
        )}
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        supportedOrientations={ALL_ORIENTATIONS}
        onRequestClose={() => setOpen(false)}
      >
        <SleepSheet
          running={state.kind !== "none"}
          counting={state.kind === "countdown"}
          hasChapters={chapters.length > 0}
          onClose={() => setOpen(false)}
        />
      </Modal>
    </>
  )
}

function SleepSheet({
  running,
  counting,
  hasChapters,
  onClose,
}: {
  running: boolean
  counting: boolean
  hasChapters: boolean
  onClose: () => void
}) {
  const [typed, setTyped] = useState("")
  const custom = parseCustomMinutes(typed)

  function choose(action: () => void) {
    action()
    onClose()
  }

  return (
    <View className="flex-1 justify-end">
      <Pressable
        className="absolute inset-0 bg-black/50"
        accessibilityRole="button"
        accessibilityLabel="Close the sleep timer"
        onPress={onClose}
      />
      {/* Never the whole height: on its side, or with large text, nothing was left above the sheet to
          tap, and the only way out was to start a timer. */}
      <View className="bg-background pb-safe-offset-3 px-safe-or-6 max-h-[85%] rounded-t-3xl pt-5">
        <Text className="text-lg font-semibold">Sleep timer</Text>
        <Text className="text-muted-foreground pt-0.5 pb-2 text-sm">
          {`${SLEEP_SHAKE_HINT} while it counts down.`}
        </Text>
        {/* The choices scroll when the window is short (landscape, large text), and above the
            keyboard while a time is typed: its number pad covered the field and its button. */}
        <ScrollView
          className="shrink"
          contentContainerClassName="gap-1"
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {SLEEP_PRESET_MINUTES.map((minutes) => (
            <Choice
              key={minutes}
              label={minutesLabel(minutes)}
              onPress={() => choose(() => sleepTimer.startMinutes(minutes))}
            />
          ))}
          {hasChapters ? (
            <Choice
              label="End of chapter"
              onPress={() => choose(sleepTimer.endOfChapter)}
            />
          ) : null}
          <Choice
            label="End of episode"
            onPress={() => choose(sleepTimer.endOfEpisode)}
          />
          <View className="flex-row items-center gap-3 py-2">
            <TextInput
              className="border-border text-foreground h-11 flex-1 rounded-xl border px-3"
              placeholder="Your own time, in minutes"
              keyboardType="number-pad"
              value={typed}
              onChangeText={setTyped}
              maxLength={4}
              accessibilityLabel="Your own time in minutes, 1 to 720"
            />
            <Pressable
              className={`h-11 justify-center rounded-xl px-5 ${
                custom === null ? "bg-secondary" : "bg-primary"
              }`}
              accessibilityRole="button"
              accessibilityLabel="Start with your own time"
              accessibilityState={{ disabled: custom === null }}
              disabled={custom === null}
              onPress={() =>
                custom !== null && choose(() => sleepTimer.startMinutes(custom))
              }
            >
              <Text
                className={
                  custom === null
                    ? "text-muted-foreground"
                    : "text-primary-foreground"
                }
              >
                Start
              </Text>
            </Pressable>
          </View>
          {counting ? (
            <Choice
              label={`Add ${SLEEP_EXTRA_MINUTES} minutes`}
              onPress={() => choose(sleepTimer.addFiveMinutes)}
            />
          ) : null}
          {running ? (
            <Choice
              label="Turn off the timer"
              destructive
              onPress={() => choose(sleepTimer.cancel)}
            />
          ) : null}
        </ScrollView>
      </View>
    </View>
  )
}

function Choice({
  label,
  onPress,
  destructive = false,
}: {
  label: string
  onPress: () => void
  destructive?: boolean
}) {
  return (
    <Pressable
      className="border-border active:bg-secondary min-h-11 justify-center border-b"
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <Text className={destructive ? "text-destructive" : ""}>{label}</Text>
    </Pressable>
  )
}
