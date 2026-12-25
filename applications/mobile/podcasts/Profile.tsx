// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"

import { GroupedSection } from "@/apple-look/GroupedList"
import {
  AboutRow,
  AdsRow,
  AppearanceRow,
  DownloadsRow,
  FilesRow,
  NotificationsRow,
  PROFILE_INSET,
  PlaybackRow,
  ReadingRow,
  ServerRow,
  ShareRow,
  SoundsRow,
  StatsRow,
} from "@/apple-look/settings/ProfileRows"
import { SettingsPage } from "@/apple-look/settings/SettingsPage"

import { useBarWord } from "./useBarWord"
import { useStatusBarStyle } from "./usePodcastsTheme"

/**
 * Profile, the account sheet: every setting of the app, for podcasts and for books. A short list of
 * rows with their present values. Each opens a page in the sheet (apple-look/settings).
 */
export function Profile() {
  const statusBarStyle = useStatusBarStyle()
  const router = useRouter()
  const barWord = useBarWord()
  return (
    <>
      <SettingsPage
        large
        title="Profile"
        right={
          <Stack.Toolbar.Button
            {...barWord("Done", "checkmark")}
            accessibilityLabel="Done"
            onPress={() => router.dismiss()}
          />
        }
      >
        <GroupedSection separatorInset={PROFILE_INSET}>
          <StatsRow />
        </GroupedSection>
        <GroupedSection separatorInset={PROFILE_INSET}>
          <AppearanceRow />
          <ReadingRow />
          <PlaybackRow />
          <DownloadsRow />
          <AdsRow />
          <NotificationsRow />
          <SoundsRow />
        </GroupedSection>
        <GroupedSection separatorInset={PROFILE_INSET}>
          <ServerRow />
          <FilesRow />
          <ShareRow />
          <AboutRow />
        </GroupedSection>
      </SettingsPage>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
    </>
  )
}
