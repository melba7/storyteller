// LOFI-FORK: the Settings page Appearance: how the whole app looks (see FORK.md).
import { View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { Segments } from "@/apple-look/Segments"
import { usePodcastsTheme } from "@/podcasts/usePodcastsTheme"
import { useGetGlobalPreferencesQuery } from "@/store/localApi"

import { SettingsPage } from "./SettingsPage"
import { ThemePictures } from "./ThemePictures"
import {
  type Look,
  LOOKS,
  lookOf,
  themePair,
  themesFor,
  withLook,
  withTheme,
} from "./appearance"

/** What stands under the switch: when each of the themes is used. */
const NOTE: Record<Look, string> = {
  automatic: "Light and dark as your iPhone, each in its own theme.",
  light: "Always light.",
  dark: "Always dark.",
}

export function AppearancePage() {
  const { choice, setChoice } = usePodcastsTheme()
  const { data: preferences } = useGetGlobalPreferencesQuery()
  const darkMode = preferences?.darkMode ?? "auto"
  const look = lookOf(choice, darkMode)
  const pair = themePair(choice)
  const groups = themesFor(look)
  return (
    <SettingsPage title="Appearance">
      <View className="pt-6">
        <Segments
          items={LOOKS}
          chosen={look}
          label="Appearance"
          fill
          onChoose={(next) => setChoice(withLook(choice, next))}
        />
      </View>
      {groups.map(({ dark, ids }, index) => (
        <GroupedSection
          key={dark ? "dark" : "light"}
          title={dark ? "Dark Theme" : "Light Theme"}
          footer={
            index < groups.length - 1
              ? undefined
              : `${NOTE[look]} The pages of your books have their own themes, under Reading.`
          }
        >
          <ThemePictures
            ids={ids}
            chosen={dark ? pair.dark : pair.light}
            onChoose={(id) => setChoice(withTheme(choice, darkMode, id))}
          />
        </GroupedSection>
      ))}
    </SettingsPage>
  )
}
