// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { StatusBar } from "expo-status-bar"

import { GroupedSection, useWordsInset } from "@/apple-look/GroupedList"
import {
  AboutRow,
  AdsRow,
  AppearanceRow,
  DownloadsRow,
  NotificationsRow,
  PlaybackRow,
  ReadingRow,
  ServerRow,
  ShareRow,
  SoundsRow,
} from "@/apple-look/settings/ProfileRows"
import { SettingsPage } from "@/apple-look/settings/SettingsPage"
import { StatsRow } from "@/apple-look/settings/StatsRow"

import { useStatusBarStyle } from "./usePodcastsTheme"

/**
 * Profile, the account sheet: every setting of the app, for podcasts and for books. The week's
 * listening first, then a short list of rows with their present values: listening, how the app
 * looks and sounds, and what it is connected to. Each opens a page in the sheet
 * (apple-look/settings).
 */
export function Profile() {
  const statusBarStyle = useStatusBarStyle()
  // The line between two rows starts where their words do.
  const inset = useWordsInset()
  return (
    <>
      <SettingsPage large title="Profile">
        <GroupedSection>
          <StatsRow />
        </GroupedSection>
        <GroupedSection separatorInset={inset}>
          <DownloadsRow />
          <PlaybackRow />
          <AdsRow />
          <NotificationsRow />
        </GroupedSection>
        <GroupedSection separatorInset={inset}>
          <AppearanceRow />
          <ReadingRow />
          <SoundsRow />
        </GroupedSection>
        <GroupedSection separatorInset={inset}>
          <ServerRow />
          <ShareRow />
          <AboutRow />
        </GroupedSection>
      </SettingsPage>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
    </>
  )
}
