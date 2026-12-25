// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { type ReactNode } from "react"
import { ScrollView } from "react-native"

import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { type Section } from "@/apple-look/section"

import { ScreenBar } from "./ScreenBar"
import { useStatusBarStyle } from "./usePodcastsTheme"

/**
 * What a tab shows until its page draws (podcasts/useTabDrawn.ts): its bar, with the large
 * title, and the switch. iOS sets up a bar's large title once, when the tab is first shown, so a
 * tab tapped before its page drew kept a small title for good without this.
 */
export function TabWaiting({
  half = "podcasts",
  title,
  more = false,
  children,
}: {
  /** Whose page is coming, Podcasts' or Books'. */
  half?: Section
  title: string
  /**
   * The "…" menu Library's bar has. Without it iOS laid the bar out again as the page came, and
   * the Books bar's buttons showed over the title for a few frames. It does nothing until then.
   */
  more?: boolean
  /** The page's own loading shapes. */
  children?: ReactNode
}) {
  const statusBarStyle = useStatusBarStyle()
  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
      >
        <PageTitle account>{title}</PageTitle>
        <SectionSwitch current={half} />
        {children}
      </ScrollView>
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar
        large
        account
        title={title}
        right={
          more ? (
            <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
              <Stack.Toolbar.MenuAction disabled onPress={() => {}}>
                Loading
              </Stack.Toolbar.MenuAction>
            </Stack.Toolbar.Menu>
          ) : undefined
        }
      />
    </>
  )
}
