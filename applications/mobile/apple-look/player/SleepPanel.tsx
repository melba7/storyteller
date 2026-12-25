// LOFI-FORK: what the sleep timer's sheet of both players holds (see docs/POLISH-DESIGN.md,
// FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"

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
 * The end of the chapter or the episode in one row, the minutes in rows of numbers. While a timer
 * runs, the time that is left stands above them in large figures and "Turn Off" below. `children`
 * comes last, such as a field for minutes of one's own.
 */
export function SleepPanel({
  left,
  ends,
  minutes,
  onChoose,
  onOff,
  hint,
  children,
}: {
  /** The time that is left, or null without a timer. */
  left: ReactNode
  ends: readonly SleepItem[]
  minutes: readonly SleepItem[]
  onChoose: (id: string) => void
  onOff: () => void
  /** The quiet line at the foot. */
  hint?: string | undefined
  children?: ReactNode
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
      {ends.length > 0 ? (
        <View className="flex-row gap-2">{ends.map(chip)}</View>
      ) : null}
      <Text variant="caption" className="text-muted-foreground px-4 pt-2">
        Minutes
      </Text>
      {rowsOf(minutes, columnsFor(minutes.length)).map((row) => (
        <View key={row[0]!.id} className="flex-row gap-2">
          {row.map(chip)}
        </View>
      ))}
      {children}
      {left === null ? null : (
        <View className="flex-row pt-2">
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
        >
          {hint}
        </Text>
      ) : null}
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
