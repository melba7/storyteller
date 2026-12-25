// LOFI-FORK: what the sleep timer's sheet of both players holds (see docs/POLISH-DESIGN.md,
// FORK.md).
import { type ReactNode, useState } from "react"
import { TextInput, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import {
  SLEEP_EXTRA_MINUTES,
  parseCustomMinutes,
} from "@/modules/podcasts/sleepTimer"

import { SheetChip } from "./SheetChip"

export interface SleepItem {
  id: string
  /** What stands on its button. */
  title: string
  /** What VoiceOver says; the title when left out. */
  label?: string
  chosen: boolean
}

/** Six times stand in rows of three, eight in rows of four. */
const columnsFor = (count: number) => (count % 4 === 0 ? 4 : 3)

function rowsOf<Item>(items: readonly Item[], columns: number): Item[][] {
  const rows: Item[][] = []
  for (let from = 0; from < items.length; from += columns) {
    rows.push(items.slice(from, from + columns))
  }
  return rows
}

/**
 * First a field for minutes of one's own, because the button's menu has the usual ones too. Then
 * these in rows of numbers, and the end of the chapter or the episode in one row. While a timer
 * runs, the time that is left stands above them in large figures, with "Add 5 Minutes" and "Turn
 * Off" below.
 */
export function SleepPanel({
  left,
  ends,
  minutes,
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
  onChoose: (id: string) => void
  /** Starts with any number of minutes, from 1 to 720. */
  onOwn: (minutes: number) => void
  /** Adds five minutes, while minutes count down. */
  onAdd?: (() => void) | undefined
  onOff: () => void
  /** The quiet line at the foot. */
  hint?: string | undefined
}) {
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
    <View className="gap-2 pt-1">
      {left === null ? null : <View className="pb-3">{left}</View>}
      <OwnMinutes onStart={onOwn} />
      <View className="gap-2 pt-3">
        {rowsOf(minutes, columnsFor(minutes.length)).map((row) => (
          <View key={row[0]!.id} className="flex-row gap-2">
            {row.map(chip)}
          </View>
        ))}
        {ends.length > 0 ? (
          <View className="flex-row gap-2">{ends.map(chip)}</View>
        ) : null}
      </View>
      {left === null ? null : (
        <View className="flex-row gap-2 pt-2">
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
      )}
      {hint ? (
        <Text
          variant="caption"
          className="text-muted-foreground px-4 pt-2 text-center"
          // No single word on the last line.
          lineBreakStrategyIOS="push-out"
        >
          {hint}
        </Text>
      ) : null}
    </View>
  )
}

function OwnMinutes({ onStart }: { onStart: (minutes: number) => void }) {
  const [typed, setTyped] = useState("")
  const minutes = parseCustomMinutes(typed)
  const { accent, quiet } = useTone()
  return (
    <View className="flex-row gap-2">
      <TextInput
        className="bg-sheet-group text-foreground min-h-11 flex-[2] rounded-full px-4 text-[15.2px]"
        maxFontSizeMultiplier={1.3}
        placeholder="Your own minutes"
        // Left out, it has the colour of the field that iOS drew last, such as a cover's.
        placeholderTextColor={quiet}
        selectionColor={accent}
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
