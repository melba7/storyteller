import { Stack, useRouter } from "expo-router"
import { useState } from "react"
import { SafeAreaProvider } from "react-native-safe-area-context"
import {
  ReanimatedLogLevel,
  configureReanimatedLogger,
} from "react-native-reanimated"

import { GroupedSection } from "@/apple-look/GroupedList"
import { ColorRow } from "@/apple-look/settings/ColorRow"
import { FieldRow } from "@/apple-look/settings/FieldRow"
import { PagePreview } from "@/apple-look/settings/PagePreview"
import { SettingsPage } from "@/apple-look/settings/SettingsPage"
import { MenuRow } from "@/apple-look/settings/rows"
import {
  type ColorTheme,
  defaultPreferences,
} from "@/database/preferencesTypes"
import { useBarWord } from "@/podcasts/useBarWord"
import { useGetGlobalPreferencesQuery } from "@/store/localApi"

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false, // Reanimated runs in strict mode by default
})

interface Props {
  initialTheme: ColorTheme
  existingNames: string[]
  onSave: (theme: ColorTheme) => void
}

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
  const { data: preferences = defaultPreferences } =
    useGetGlobalPreferencesQuery()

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
      <PagePreview
        preferences={preferences}
        colors={{ foreground, background }}
      />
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
        <MenuRow
          title="Used For"
          value={isDark}
          choices={[false, true]}
          label={(dark) => (dark ? "Dark Pages" : "Light Pages")}
          onChoose={setIsDark}
        />
      </GroupedSection>
    </SettingsPage>
  )
}
