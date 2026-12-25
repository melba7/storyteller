// LOFI-FORK: what the speed sheet of both players holds (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { type Segment, Segments } from "@/apple-look/Segments"
import { Slider } from "@/components/ui/slider"
import { Text } from "@/components/ui/text"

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
 * The speed in large figures, a slider for all of them and the usual ones. `children` stands below
 * them, such as "Only This Show".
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
      <View
        className="px-1"
        // One step for a swipe up or down with VoiceOver. iOS's slider jumps by a tenth of itself.
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Speed"
        accessibilityValue={{ text: speedWord(value) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) =>
          change(speedAfter(value, actionName === "increment" ? 1 : -1, range))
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
