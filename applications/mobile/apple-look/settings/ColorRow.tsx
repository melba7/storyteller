// LOFI-FORK: a colour as a row of a settings group (see FORK.md).
import { useState } from "react"
import { View } from "react-native"
import BaseColorPicker, {
  HueSlider,
  InputWidget as BaseInputWidget,
  Panel1,
} from "reanimated-color-picker"
import { withUniwind } from "uniwind"

import { GroupedRow } from "@/apple-look/GroupedList"

const ColorPicker = withUniwind(BaseColorPicker)
const InputWidget = withUniwind(BaseInputWidget)

/** The picker answers with a see-through part at the end, which no saved colour has. */
const plain = (hex: string) => hex.slice(0, 7)

/**
 * The row shows the colour. A tap opens the picker right under it, and another one puts it away.
 * `onChange` follows the finger, `onDone` comes when it is lifted.
 */
export function ColorRow({
  title,
  value,
  onChange,
  onDone,
}: {
  title: string
  value: string
  onChange?: (value: string) => void
  onDone?: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <View>
      <GroupedRow
        title={title}
        hideChevron
        accessibilityLabel={`${title}, ${value}`}
        trailing={
          <View
            className="border-foreground/20 h-8 w-8 rounded-full border"
            style={{ backgroundColor: value }}
          />
        }
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <ColorPicker
          className="gap-4 px-5 pt-1 pb-4"
          value={value}
          {...(onChange
            ? {
                onChange: ({ hex }: { hex: string }) => onChange(plain(hex)),
              }
            : {})}
          {...(onDone
            ? { onComplete: ({ hex }: { hex: string }) => onDone(plain(hex)) }
            : {})}
        >
          <Panel1 style={{ height: 150 }} />
          <HueSlider />
          <InputWidget
            iconColorClassName="accent-foreground"
            inputClassName="border-border text-foreground"
            inputTitleClassName="text-foreground"
          />
        </ColorPicker>
      ) : null}
    </View>
  )
}
