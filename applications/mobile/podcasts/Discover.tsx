// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { StatusBar } from "expo-status-bar"

import { DiscoverBrowse } from "./DiscoverBrowse"
import { ScreenBar } from "./ScreenBar"
import { useStatusBarStyle } from "./usePodcastsTheme"

/**
 * The New tab, which the app opens with: the newest episodes of the followed shows, then the
 * featured shows, the charts, what is suggested and the categories.
 */
export function Discover() {
  const statusBarStyle = useStatusBarStyle()
  return (
    <>
      <DiscoverBrowse />
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar large account title="New" />
    </>
  )
}
