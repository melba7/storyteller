import { Stack, useRouter } from "expo-router"
import { useState } from "react"
import { View } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import {
  ReanimatedLogLevel,
  configureReanimatedLogger,
} from "react-native-reanimated"

import { GroupedSection } from "@/apple-look/GroupedList"
import { ColorRow } from "@/apple-look/settings/ColorRow"
import { FieldRow } from "@/apple-look/settings/FieldRow"
import { Segments } from "@/apple-look/settings/Segments"
import { SettingsPage } from "@/apple-look/settings/SettingsPage"
import { type ColorTheme } from "@/database/preferencesTypes"
import { useBarWord } from "@/podcasts/useBarWord"

import { Text } from "./ui/text"

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false, // Reanimated runs in strict mode by default
})

interface Props {
  initialTheme: ColorTheme
  existingNames: string[]
  onSave: (theme: ColorTheme) => void
}

const KINDS = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
] as const

/** The sides come from the sheet the editor stands in, not from the window behind it. */
export function CustomThemeEditor(props: Props) {
  return (
    <SafeAreaProvider>
      <Editor {...props} />
    </SafeAreaProvider>
  )
}

function Editor({ initialTheme, existingNames, onSave }: Props) {
  const router = useRouter()
  const barWord = useBarWord()

  const [foreground, setForeground] = useState(initialTheme.foreground)
  const [background, setBackground] = useState(initialTheme.background)
  const [name, setName] = useState(initialTheme.name)
  const [isDark, setIsDark] = useState(initialTheme.isDark)

  const trimmedName = name.trim()
  const isDuplicateName = existingNames.some((n) => n === trimmedName)
  const cannotSave = !trimmedName || isDuplicateName

  return (
    <SettingsPage
      form
      title={initialTheme.name ? "Edit Theme" : "New Theme"}
      left={
        <Stack.Toolbar.Button
          {...barWord("Cancel", "xmark")}
          accessibilityLabel="Cancel"
          onPress={() => router.back()}
        />
      }
      right={
        <Stack.Toolbar.Button
          {...barWord("Save", "checkmark")}
          accessibilityLabel="Save custom theme"
          disabled={cannotSave}
          onPress={() =>
            onSave({
              name: trimmedName,
              isDark,
              foreground: foreground.slice(0, 7),
              background: background.slice(0, 7),
            })
          }
        />
      }
    >
      <View
        className="border-border mt-4 rounded-[26px] border px-5 py-6"
        style={{ backgroundColor: background }}
        accessible
        accessibilityLabel="How a page looks"
      >
        <Text
          variant="body"
          style={{
            color: foreground,
            fontFamily: "Literata_500Medium",
            lineHeight: 26,
          }}
          maxFontSizeMultiplier={1.3}
        >
          It is a truth universally acknowledged, that a single man in
          possession of a good fortune, must be in want of a wife.
        </Text>
      </View>
      <GroupedSection title="Name">
        <FieldRow
          label="Theme name"
          placeholder="Name of the theme"
          value={name}
          problem={
            isDuplicateName
              ? `A theme named “${trimmedName}” already exists. Choose a different name.`
              : null
          }
          returnKeyType="done"
          onChangeText={setName}
        />
      </GroupedSection>
      <GroupedSection title="Colors">
        <ColorRow
          title="Text Color"
          value={foreground}
          onChange={setForeground}
        />
        <ColorRow
          title="Page Color"
          value={background}
          onChange={setBackground}
        />
      </GroupedSection>
      <GroupedSection
        title="Used As"
        footer="A light theme is offered for light pages, a dark one for dark pages."
      >
        <View className="px-3 py-1.5">
          <Segments
            items={KINDS}
            chosen={isDark ? "dark" : "light"}
            label="Kind of theme"
            onChoose={(kind) => setIsDark(kind === "dark")}
          />
        </View>
      </GroupedSection>
    </SettingsPage>
  )
}
