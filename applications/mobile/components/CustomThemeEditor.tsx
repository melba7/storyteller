import { useRouter } from "expo-router"
import { ChevronDown } from "lucide-react-native"
import { useState } from "react"
import { View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"
import {
  ReanimatedLogLevel,
  configureReanimatedLogger,
} from "react-native-reanimated"
import BaseColorPicker, {
  HueSlider,
  InputWidget as BaseInputWidget,
  Panel1,
} from "reanimated-color-picker"
import { withUniwind } from "uniwind"

import { ColorPreview } from "@/apple-look/ColorPreview"
import { SheetPage } from "@/apple-look/SheetPage"
import { type ColorTheme } from "@/database/preferencesTypes"

import { ButtonGroup, ButtonGroupButton } from "./ui/ButtonGroup"
import { Group } from "./ui/Group"
import { Button } from "./ui/button"
import { Icon } from "./ui/icon"
import { Input } from "./ui/input"
import { Text } from "./ui/text"

const ColorPicker = withUniwind(BaseColorPicker)

const InputWidget = withUniwind(BaseInputWidget)

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false, // Reanimated runs in strict mode by default
})

interface Props {
  initialTheme: ColorTheme
  existingNames: string[]
  onSave: (theme: ColorTheme) => void
}

export function CustomThemeEditor({
  initialTheme,
  existingNames,
  onSave,
}: Props) {
  const router = useRouter()

  const [foreground, setForeground] = useState(initialTheme.foreground)
  const [background, setBackground] = useState(initialTheme.background)
  const [name, setName] = useState(initialTheme.name)
  const [isDark, setIsDark] = useState(initialTheme.isDark)

  const trimmedName = name.trim()
  const isDuplicateName = existingNames.some((n) => n === trimmedName)
  const cannotSave = !trimmedName || isDuplicateName
  // A pale fill of the edited theme's text colour: the app's own colours can't be read on it.
  const faint = { backgroundColor: `${foreground.slice(0, 7)}19` }

  return (
    <SheetPage className="flex-1" style={{ backgroundColor: background }}>
      <View
        className="android:pt-safe w-full flex-row items-center px-4 pb-4"
        style={{ backgroundColor: background }}
      >
        <Button
          accessibilityLabel="Close custom theme editor"
          variant="ghost"
          size="icon"
          onPress={() => {
            router.back()
          }}
        >
          <Icon as={ChevronDown} size={24} color={foreground} />
        </Button>
      </View>
      <ScrollView
        className="flex-1"
        style={{ backgroundColor: background }}
        contentContainerClassName="gap-4 pb-safe px-6"
        // Save and the colours take the first tap after a name was typed.
        keyboardShouldPersistTaps="handled"
        // The lower colour's field is near the end, where the keyboard would cover it.
        automaticallyAdjustKeyboardInsets
      >
        <Text
          variant="h2"
          className="border-b-0 text-[28px] font-bold"
          style={{ color: foreground }}
        >
          Custom theme
        </Text>
        <ButtonGroup value={isDark} onChange={setIsDark}>
          <ButtonGroupButton accessibilityLabel="Use light theme" value={false}>
            <Text>Light</Text>
          </ButtonGroupButton>
          <ButtonGroupButton accessibilityLabel="Use dark theme" value={true}>
            <Text>Dark</Text>
          </ButtonGroupButton>
        </ButtonGroup>
        <Text className="text-[17px]" style={{ color: foreground }}>
          Theme name
        </Text>
        <Input
          accessibilityLabel="Theme name"
          value={name}
          onChangeText={setName}
          style={[{ color: foreground }, faint]}
        />
        {isDuplicateName && (
          <Text className="text-[13px]" style={{ color: foreground }}>
            A theme named “{trimmedName}” already exists. Choose a different
            name.
          </Text>
        )}
        <Text
          className="mt-4 self-center text-lg"
          style={{ color: foreground }}
        >
          Foreground color
        </Text>
        <ColorPicker
          className="mx-auto mb-4 w-62.5 gap-4"
          value={foreground}
          onChange={(result) => {
            setForeground(result.hex)
          }}
        >
          <ColorPreview />
          <Panel1 />
          <HueSlider />
          <InputWidget
            iconColor={foreground}
            inputStyle={{ color: foreground, ...faint }}
            inputClassName="border-secondary"
            inputTitleStyle={{ color: foreground }}
          />
        </ColorPicker>
        <Text className="self-center text-lg" style={{ color: foreground }}>
          Background color
        </Text>
        <ColorPicker
          className="m-auto w-62.5 gap-4"
          value={background}
          onChange={(result) => {
            setBackground(result.hex)
          }}
        >
          <ColorPreview />
          <Panel1 />
          <HueSlider />
          <InputWidget
            iconColor={foreground}
            inputStyle={{ color: foreground, ...faint }}
            inputClassName="border-secondary"
            inputTitleStyle={{ color: foreground }}
          />
        </ColorPicker>
        <Group className="justify-end">
          <Button
            accessibilityLabel="Save custom theme"
            className="mb-6 w-full"
            disabled={cannotSave}
            style={cannotSave ? faint : undefined}
            onPress={() => {
              onSave({
                name: trimmedName,
                isDark,
                foreground: foreground.slice(0, 7),
                background: background.slice(0, 7),
              })
            }}
          >
            <Text style={cannotSave ? { color: foreground } : undefined}>
              Save
            </Text>
          </Button>
        </Group>
      </ScrollView>
    </SheetPage>
  )
}
