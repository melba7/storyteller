import { type ReactNode, useEffect, useRef, useState } from "react"
import {
  ScrollView,
  type ScrollViewInstance,
  useWindowDimensions,
} from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"
import {
  ReanimatedLogLevel,
  configureReanimatedLogger,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import BaseColorPicker, {
  HueSlider,
  InputWidget as BaseInputWidget,
  Panel1,
  Swatches,
} from "reanimated-color-picker"
import { withUniwind } from "uniwind"

import { ColorPreview } from "@/apple-look/ColorPreview"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Text } from "@/components/ui/text"

const ColorPicker = withUniwind(BaseColorPicker)

const InputWidget = withUniwind(BaseInputWidget)

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false, // Reanimated runs in strict mode by default
})

/** The height of the dialog's padding and of its Save button. */
const DIALOG_FRAME = 108

/**
 * The colours. In a low window, and while the code is typed, they scroll and Save stays in sight.
 * A part of its own, because the picker drops the keyboard when it is drawn again.
 */
function Colours({ children }: { children: ReactNode }) {
  const scroll = useRef<ScrollViewInstance>(null)
  const { height } = useWindowDimensions()
  const { top, bottom } = useSafeAreaInsets()
  const keyboard = useKeyboardState((state) =>
    state.isVisible ? state.height : 0,
  )

  useEffect(() => {
    if (keyboard > 0) scroll.current?.scrollToEnd()
  }, [keyboard])

  return (
    <ScrollView
      ref={scroll}
      style={{
        maxHeight:
          height -
          Math.max(top, 8) -
          Math.max(bottom, keyboard + 8) -
          DIALOG_FRAME,
      }}
      alwaysBounceVertical={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  )
}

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
  const { height } = useWindowDimensions()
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
        <Colours>
          <ColorPicker
            className="m-auto w-62.5 gap-4"
            value={value}
            onChange={(result) => {
              setValue(result.hex)
            }}
          >
            <ColorPreview />
            <Panel1 style={{ height: height < 760 ? 140 : 200 }} />
            <HueSlider />
            <Swatches />
            <InputWidget
              iconColorClassName="accent-foreground"
              inputClassName="border-secondary text-foreground"
              inputTitleClassName="text-foreground"
            />
          </ColorPicker>
        </Colours>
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
