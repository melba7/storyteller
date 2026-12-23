// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { ScrollView } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"

import { ScreenBar } from "./ScreenBar"
import { SectionMenuButton } from "./SectionMenu"
import { useStatusBarStyle } from "./usePodcastsTheme"

/**
 * What a tab shows until its page draws (podcasts/useTabDrawn.ts): its bar, with the large
 * title, and the switch. iOS sets up a bar's large title once, when the tab is first shown, so a
 * tab tapped before its page drew kept a small title for good without this.
 */
export function TabWaiting({
  title,
  menu = false,
}: {
  title: string
  /** The side menu's button at the top left, as on New and Library. */
  menu?: boolean
}) {
  const statusBarStyle = useStatusBarStyle()
  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
      >
        <SectionSwitch current="podcasts" />
      </ScrollView>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar
        large
        account
        title={title}
        left={
          menu ? (
            <Stack.Toolbar.View>
              <SectionMenuButton current="podcasts" />
            </Stack.Toolbar.View>
          ) : undefined
        }
      />
    </>
  )
}
