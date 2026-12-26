import { useRouter } from "expo-router"
import { useColorScheme } from "react-native"

import { pageTheme } from "@/apple-look/settings/reading"
import { CustomThemeEditor } from "@/components/CustomThemeEditor"
import {
  useGetGlobalPreferencesQuery,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"

export default function NewCustomThemeScreen() {
  const systemIsDark = useColorScheme() === "dark"
  const router = useRouter()

  const { data: preferences } = useGetGlobalPreferencesQuery()
  const [updatePreference] = useUpdateGlobalPreferenceMutation()

  // LOFI-FORK: it starts as the theme that books have now, so also as its kind, light or dark
  const now = preferences && pageTheme(preferences, systemIsDark)
  if (!now) return null

  return (
    <CustomThemeEditor
      initialTheme={{ ...now, name: "" }}
      existingNames={(preferences?.colorThemes ?? []).map(
        (theme) => theme.name,
      )}
      onSave={(theme) => {
        updatePreference({
          name: "colorThemes",
          value: [...(preferences?.colorThemes ?? []), theme],
        })
          .unwrap()
          .then(() => {
            updatePreference({
              name: theme.isDark ? "darkTheme" : "lightTheme",
              value: theme.name,
            })
          })

        router.back()
      }}
    />
  )
}
