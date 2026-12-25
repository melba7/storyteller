// LOFI-FORK: what the speed sheet of both players holds (see docs/POLISH-DESIGN.md, FORK.md).
import { type LucideIcon, Minus, Plus } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { type Segment, Segments } from "@/apple-look/Segments"
import { Slider } from "@/components/ui/slider"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { pick } from "@/podcasts/haptics"

import { SheetChip } from "./SheetChip"
import { type SpeedRange, speedAfter, speedOn, speedWord } from "./speedSteps"

const tabular = { fontVariant: ["tabular-nums" as const] }

/** Two speeds that are kept apart, such as those of listening and of reading along. */
export interface SpeedTabs<Id extends string> {
  items: readonly Segment<Id>[]
  chosen: Id
  onChoose: (id: Id) => void
}

/**
 * The speed in large figures, one step slower and faster beside a slider, and the usual speeds.
 * `children` stands below them, such as "Only This Show".
 */
export function SpeedPanel<Id extends string = string>({
  value,
  onChange,
  presets,
  tabs,
  children,
  ...range
}: SpeedRange & {
  value: number
  onChange: (speed: number) => void
  /** Five at most, in one row. */
  presets: readonly number[]
  tabs?: SpeedTabs<Id> | undefined
  children?: ReactNode
}) {
  const step = (direction: 1 | -1) => {
    const speed = speedAfter(value, direction, range)
    if (speed === value) return
    pick()
    onChange(speed)
  }
  return (
    <View className="gap-5 pt-1">
      {tabs ? <Segments {...tabs} label="The speed for" /> : null}
      <Text
        variant="pageTitle"
        className="text-center"
        style={tabular}
        accessibilityLabel={`Speed ${speedWord(value)}`}
      >
        {speedWord(value)}
      </Text>
      <View className="flex-row items-center gap-3">
        <Step
          symbol="minus"
          fallback={Minus}
          label="Slower"
          onPress={() => step(-1)}
        />
        <Slider
          accessibilityLabel="Speed"
          className="flex-1"
          start={range.min}
          stop={range.max}
          step={range.step}
          value={value}
          onValueChange={(next) => {
            const speed = speedOn(next, range)
            if (speed !== value) onChange(speed)
          }}
        />
        <Step
          symbol="plus"
          fallback={Plus}
          label="Faster"
          onPress={() => step(1)}
        />
      </View>
      <View className="flex-row gap-2">
        {presets.map((preset) => (
          <SheetChip
            key={preset}
            title={speedWord(preset)}
            label={`Speed ${speedWord(preset)}`}
            chosen={preset === value}
            onPress={() => onChange(preset)}
          />
        ))}
      </View>
      {children}
    </View>
  )
}

function Step({
  symbol,
  fallback,
  label,
  onPress,
}: {
  symbol: "minus" | "plus"
  fallback: LucideIcon
  label: string
  onPress: () => void
}) {
  const ink = useCSSVariable("--color-foreground") as string
  return (
    <Pressable
      className="bg-sheet-group size-11 items-center justify-center rounded-full active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <SFIcon name={symbol} size={18} color={ink} fallback={fallback} />
    </Pressable>
  )
}
