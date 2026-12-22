import { useState } from "react"
import {
  ReanimatedLogLevel,
  configureReanimatedLogger,
} from "react-native-reanimated"
import BaseColorPicker, {
  HueSlider,
  InputWidget as BaseInputWidget,
  Panel1,
  Preview,
  Swatches,
} from "reanimated-color-picker"
import { withUniwind } from "uniwind"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Text } from "@/components/ui/text"

const ColorPicker = withUniwind(BaseColorPicker)

const InputWidget = withUniwind(BaseInputWidget)

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false, // Reanimated runs in strict mode by default
})

interface Props {
  accessibilityLabel: string
  initialValue: string
  onSave: (value: string) => void
}

export function ColorPickerDialog({
  accessibilityLabel,
  initialValue,
  onSave,
}: Props) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(initialValue)
  return (
    <Dialog
      className="self-end"
      open={open}
      onOpenChange={(next) => {
        // A colour that was tried but not saved is forgotten.
        if (next) setValue(initialValue)
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button
          accessibilityLabel={accessibilityLabel}
          className="border-foreground/10 h-8 w-8 rounded-full border"
          variant="ghost"
          style={{ backgroundColor: initialValue }}
          size="icon"
        />
      </DialogTrigger>
      <DialogContent className="w-screen max-w-100">
        <ColorPicker
          className="m-auto w-62.5 gap-4"
          value={value}
          onChange={(result) => {
            setValue(result.hex)
          }}
        >
          <Preview />
          <Panel1 />
          <HueSlider />
          <Swatches />
          <InputWidget
            iconColorClassName="accent-foreground"
            inputClassName="border-secondary text-foreground"
            inputTitleClassName="text-foreground"
          />
        </ColorPicker>
        <Button
          className="self-end"
          onPress={() => {
            onSave(value.slice(0, 7))
            setOpen(false)
          }}
        >
          <Text>Save</Text>
        </Button>
      </DialogContent>
    </Dialog>
  )
}
