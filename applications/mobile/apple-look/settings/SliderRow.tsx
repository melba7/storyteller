// LOFI-FORK: a settings row with a number that one sees or feels (see FORK.md).
import { View } from "react-native"

import { GroupedRow } from "@/apple-look/GroupedList"
import { Slider } from "@/components/ui/slider"

/** The words, the value as `text` at the right, and iOS's slider over the row's whole width. */
export function SliderRow({
  title,
  value,
  text,
  min,
  max,
  step,
  onChange,
}: {
  title: string
  value: number
  text: string
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <GroupedRow title={title} value={text}>
      <View className="-mt-1 pb-2.5">
        <Slider
          accessibilityLabel={title}
          start={min}
          stop={max}
          step={step}
          value={value}
          onValueChange={(next) => {
            // Without the crumbs of adding up steps such as 0.05.
            const whole = Math.round(next * 100) / 100
            if (whole !== value) onChange(whole)
          }}
        />
      </View>
    </GroupedRow>
  )
}
