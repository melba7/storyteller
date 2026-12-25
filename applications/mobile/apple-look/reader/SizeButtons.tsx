// LOFI-FORK: smaller and larger words, for the reading settings (see docs/POLISH-DESIGN.md, FORK.md).
import { Pressable, View } from "react-native"

import { groupLineClass, useGroupClass } from "@/apple-look/GroupedList"
import { steppedValue } from "@/apple-look/settings/steps"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { pick } from "@/podcasts/haptics"

/** The steps of the text's size, as they were on the slider before. */
const RANGE = { min: 0.7, max: 2, step: 0.05 }

interface Props {
  scale: number
  onChange: (scale: number) => void
}

/** The row below in a box of its own. */
export function SizeButtons(props: Props) {
  return (
    <View className={cn(useGroupClass(), "mt-2")}>
      <SizeRow {...props} />
    </View>
  )
}

/** A small A, how large the words are now, and a large A, as a row of a group. */
export function SizeRow({ scale, onChange }: Props) {
  const button = (direction: 1 | -1) => {
    const next = steppedValue(scale, direction, RANGE)
    const isEnd = next === scale
    return (
      <Pressable
        className={cn(
          "h-14 flex-1 items-center justify-center active:opacity-50",
          isEnd && "opacity-30",
        )}
        accessibilityRole="button"
        accessibilityLabel={direction === 1 ? "Larger text" : "Smaller text"}
        disabled={isEnd}
        onPress={() => {
          pick()
          onChange(next)
        }}
      >
        <Text
          variant={direction === 1 ? "headline" : "second"}
          allowFontScaling={false}
        >
          A
        </Text>
      </Pressable>
    )
  }
  return (
    <View className="flex-row items-center">
      {button(-1)}
      <View className={cn("h-6 w-px", groupLineClass)} />
      <Text
        variant="second"
        className="text-muted-foreground min-w-20 px-2 text-center"
        style={{ fontVariant: ["tabular-nums"] }}
        maxFontSizeMultiplier={1.5}
        accessibilityLabel={`Text size ${Math.round(scale * 100)}%`}
      >
        {`${Math.round(scale * 100)}%`}
      </Text>
      <View className={cn("h-6 w-px", groupLineClass)} />
      {button(1)}
    </View>
  )
}
