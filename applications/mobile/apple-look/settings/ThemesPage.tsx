// LOFI-FORK: the themes for the pages of books, the app's and one's own (see FORK.md).
import { type Href, useRouter } from "expo-router"
import { Plus } from "lucide-react-native"
import { View } from "react-native"

import { GroupedSection, useWordsInset } from "@/apple-look/GroupedList"
import { canDeleteTheme, themesInUse } from "@/apple-look/themesInUse"
import { Text } from "@/components/ui/text"
import { type ColorTheme, type Preferences } from "@/database/preferencesTypes"
import { pushOnce } from "@/modules/podcasts/routes"
import {
  useGetGlobalPreferencesQuery,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"

import { SettingsPage } from "./SettingsPage"
import { SwipeAway } from "./SwipeAway"
import { fontFace } from "./reading"
import { ActionRow, LinkRow } from "./rows"

/** `editor` is the address of the editor, which differs between the account sheet and the reader. */
export function ThemesPage({ editor }: { editor: string }) {
  const router = useRouter()
  const { data: preferences } = useGetGlobalPreferencesQuery()
  const open = (name: string) =>
    pushOnce(router, { pathname: `${editor}/[name]`, params: { name } } as {
      pathname: "/custom-theme/[name]"
      params: { name: string }
    })
  return (
    <SettingsPage title="Custom Themes">
      {preferences ? (
        <>
          <Themes dark={false} preferences={preferences} onOpen={open} />
          <Themes dark preferences={preferences} onOpen={open} />
          <GroupedSection footer="Swipe a theme to the left to delete it.">
            <ActionRow
              title="New Theme"
              label="Create new custom theme"
              symbol={{ name: "plus", fallback: Plus }}
              onPress={() => pushOnce(router, `${editor}/new` as Href & string)}
            />
          </GroupedSection>
        </>
      ) : null}
    </SettingsPage>
  )
}

function Themes({
  dark,
  preferences,
  onOpen,
}: {
  dark: boolean
  preferences: Preferences
  onOpen: (name: string) => void
}) {
  const { colorThemes, lightTheme, darkTheme } = preferences
  const [updatePreference] = useUpdateGlobalPreferenceMutation()
  const inset = useWordsInset()
  const themes = colorThemes.filter(({ isDark }) => isDark === dark)
  if (themes.length === 0) return null

  function remove(theme: ColorTheme) {
    const left = colorThemes.filter(({ name }) => name !== theme.name)
    // Another theme takes over before the one in use goes.
    const next = themesInUse(left, preferences)
    if (next.lightTheme !== lightTheme)
      void updatePreference({ name: "lightTheme", value: next.lightTheme })
    if (next.darkTheme !== darkTheme)
      void updatePreference({ name: "darkTheme", value: next.darkTheme })
    void updatePreference({ name: "colorThemes", value: left })
  }

  return (
    <GroupedSection title={dark ? "Dark" : "Light"} separatorInset={inset}>
      {themes.map((theme) => (
        <SwipeAway
          key={theme.name}
          label={`Delete custom theme ${theme.name}`}
          enabled={canDeleteTheme(colorThemes, theme)}
          onDelete={() => remove(theme)}
        >
          <LinkRow
            title={theme.name}
            label={`Edit custom theme ${theme.name}`}
            value={
              theme.name === (dark ? darkTheme : lightTheme)
                ? "In Use"
                : undefined
            }
            leading={<ThemeSwatch theme={theme} />}
            onPress={() => onOpen(theme.name)}
          />
        </SwipeAway>
      ))}
    </GroupedSection>
  )
}

/** Two letters in the theme's colours. */
export function ThemeSwatch({
  theme: { foreground, background },
}: {
  theme: Pick<ColorTheme, "foreground" | "background">
}) {
  return (
    <View
      className="border-foreground/20 h-[30px] w-[30px] items-center justify-center rounded-[8px] border"
      style={{ backgroundColor: background }}
    >
      <Text
        variant="caption"
        allowFontScaling={false}
        style={{ color: foreground, fontFamily: fontFace("Literata") }}
      >
        Aa
      </Text>
    </View>
  )
}
