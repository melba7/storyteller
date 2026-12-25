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
import {
  type SpeedRange,
  fingerCanStep,
  speedAfter,
  speedOn,
  speedWord,
} from "./speedSteps"

const tabular = { fontVariant: ["tabular-nums" as const] }

/** Two speeds that are kept apart, such as those of listening and of reading along. */
export interface SpeedTabs<Id extends string> {
  items: readonly Segment<Id>[]
  chosen: Id
  onChoose: (id: Id) => void
}

/**
 * The speed in large figures, a slider for all of them and the usual ones. Beside the slider are
 * two buttons where its steps are too narrow for a finger. `children` stands below them, such as
 * "Only This Show".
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
  const change = (speed: number) => {
    if (speed !== value) onChange(speed)
  }
  const step = (direction: 1 | -1) =>
    change(speedAfter(value, direction, range))
  const fine = !fingerCanStep(range)
  return (
    <View className="gap-5 pt-1">
      {tabs ? (
        // As wide as such a control gets, in the middle over the figures.
        <View className="mx-auto w-full max-w-[404px]">
          <Segments {...tabs} label="The speed for" />
        </View>
      ) : null}
      <Text
        variant="pageTitle"
        className="text-center"
        style={tabular}
        accessibilityLabel={`Speed ${speedWord(value)}`}
      >
        {speedWord(value)}
      </Text>
      <View className="flex-row items-center gap-3">
        {fine ? (
          <Step
            symbol="minus"
            fallback={Minus}
            label="Slower"
            onPress={() => step(-1)}
          />
        ) : null}
        <View
          className="flex-1"
          // One step for a swipe up or down with VoiceOver. iOS's slider jumps by a tenth of itself.
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Speed"
          accessibilityValue={{ text: speedWord(value) }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={({ nativeEvent: { actionName } }) =>
            step(actionName === "increment" ? 1 : -1)
          }
        >
          <Slider
            start={range.min}
            stop={range.max}
            step={range.step}
            value={value}
            onValueChange={(next) => change(speedOn(next, range))}
          />
        </View>
        {fine ? (
          <Step
            symbol="plus"
            fallback={Plus}
            label="Faster"
            onPress={() => step(1)}
          />
        ) : null}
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
      onPress={() => {
        pick()
        onPress()
      }}
    >
      <SFIcon name={symbol} size={18} color={ink} fallback={fallback} />
    </Pressable>
  )
}
