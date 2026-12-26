// LOFI-FORK: what the sleep timer's sheet of both players holds (see docs/POLISH-DESIGN.md,
// FORK.md).
import { type ReactNode, useState } from "react"
import { TextInput, View } from "react-native"

import { WordButton } from "@/apple-look/Buttons"
import { useTone } from "@/apple-look/Tone"
import { minutesRoom } from "@/apple-look/sleepChoices"
import { useFontScale } from "@/apple-look/useFontScale"
import { Text } from "@/components/ui/text"
import {
  SLEEP_EXTRA_MINUTES,
  SLEEP_LONGEST_MINUTES,
  parseCustomMinutes,
} from "@/modules/podcasts/sleepTimer"

import { HalfSheet } from "./HalfSheet"
import { SheetChip } from "./SheetChip"

const TITLE = "Sleep Timer"

export interface SleepItem {
  id: string
  /** What stands on its button. */
  title: string
  /** What VoiceOver says; the title when left out. */
  label?: string
  chosen: boolean
}

function pairsOf<Item>(items: readonly Item[]): Item[][] {
  const pairs: Item[][] = []
  for (let from = 0; from < items.length; from += 2) {
    pairs.push(items.slice(from, from + 2))
  }
  return pairs
}

/**
 * The choices in the order they are used: the end of the chapter or the episode, the usual minutes,
 * and a plain word that opens a field for any other number. While a timer runs, the time that is
 * left stands above them in large figures, over "Add 5 Minutes" and "Turn Off". The field stands
 * alone: with all of it over the keyboard the sheet reached up to the clock of a closed iPhone Duo.
 */
export function SleepPanel({
  left,
  ends,
  minutes,
  other,
  onChoose,
  onOwn,
  onAdd,
  onOff,
  hint,
}: {
  /** The time that is left, or null without a timer. */
  left: ReactNode
  ends: readonly SleepItem[]
  minutes: readonly SleepItem[]
  /** It opens with the field: one comes from "Other Time…" of the button's menu. */
  other: boolean
  onChoose: (id: string) => void
  /** Starts with any number of minutes, from 1 to 720. */
  onOwn: (minutes: number) => void
  /** Adds five minutes, while minutes count down. */
  onAdd?: (() => void) | undefined
  onOff: () => void
  /** The quiet line at the foot. */
  hint?: string | undefined
}) {
  const [own, setOwn] = useState(other)
  const fontScale = useFontScale()
  if (own)
    return (
      <HalfSheet title={TITLE} onBack={other ? undefined : () => setOwn(false)}>
        <OwnTime onStart={onOwn} />
      </HalfSheet>
    )
  const chip = ({ id, title, label = title, chosen }: SleepItem) => (
    <SheetChip
      key={id}
      title={title}
      label={label}
      chosen={chosen}
      onPress={() => onChoose(id)}
    />
  )
  return (
    <HalfSheet title={TITLE}>
      <View className="gap-2 pt-1">
        {left === null ? null : (
          <View className="gap-4 pb-3">
            {left}
            <View className="flex-row gap-2">
              {onAdd ? (
                <SheetChip
                  title={`Add ${SLEEP_EXTRA_MINUTES} Minutes`}
                  label={`Add ${SLEEP_EXTRA_MINUTES} minutes`}
                  onPress={onAdd}
                />
              ) : null}
              <SheetChip
                title="Turn Off"
                label="Turn off the sleep timer"
                onPress={onOff}
              />
            </View>
          </View>
        )}
        {ends.length > 0 ? (
          <View className="flex-row gap-2">{ends.map(chip)}</View>
        ) : null}
        {/* Four beside each other, or two where the words need more room than the sheet has. */}
        <View className="flex-row flex-wrap gap-2">
          {pairsOf(minutes).map((pair) => (
            <View
              key={pair[0]!.id}
              className="grow basis-[40%] flex-row gap-2"
              style={{ minWidth: 2 * minutesRoom(fontScale) + 8 }}
            >
              {pair.map(chip)}
            </View>
          ))}
        </View>
        <View className="items-center">
          <WordButton
            label="Other Time…"
            accessibilityLabel="Other Time…"
            onPress={() => setOwn(true)}
          />
        </View>
        {hint ? (
          <Text
            variant="caption"
            className="text-muted-foreground px-4 pt-1 text-center"
            // No single word on the last line.
            lineBreakStrategyIOS="push-out"
          >
            {hint}
          </Text>
        ) : null}
      </View>
    </HalfSheet>
  )
}

/** The field for any number of minutes. "Start" comes with a number that can be used. */
function OwnTime({ onStart }: { onStart: (minutes: number) => void }) {
  const [typed, setTyped] = useState("")
  const minutes = parseCustomMinutes(typed)
  const { accent, quiet } = useTone()
  const start = () => {
    if (minutes !== null) onStart(minutes)
  }
  return (
    <View className="flex-row gap-2 pt-1">
      <TextInput
        className="bg-sheet-group text-foreground min-h-11 flex-[2] rounded-full px-4 text-[15.2px]"
        maxFontSizeMultiplier={1.3}
        placeholder={`Minutes, 1 to ${SLEEP_LONGEST_MINUTES}`}
        // Left out, it has the colour of the field that iOS drew last, such as a cover's.
        placeholderTextColor={quiet}
        selectionColor={accent}
        keyboardType="number-pad"
        autoFocus
        value={typed}
        onChangeText={setTyped}
        // The number pad has no return key, but other keyboards do.
        onSubmitEditing={start}
        maxLength={3}
        accessibilityLabel={`Your own time in minutes, 1 to ${SLEEP_LONGEST_MINUTES}`}
      />
      {minutes === null ? null : (
        <View className="flex-1 flex-row">
          <SheetChip
            title="Start"
            label="Start with your own time"
            chosen
            onPress={start}
          />
        </View>
      )}
    </View>
  )
}

/** The time that is left, in large figures. `spoken` is for VoiceOver, such as "12 minutes left". */
export function SleepLeft({ time, spoken }: { time: string; spoken: string }) {
  return (
    <Text
      variant="pageTitle"
      className="text-center"
      style={{ fontVariant: ["tabular-nums"] }}
      accessibilityLabel={spoken}
    >
      {time}
    </Text>
  )
}
