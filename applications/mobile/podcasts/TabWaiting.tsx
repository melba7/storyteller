// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { ScrollView, View } from "react-native"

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
  shape = "shelves",
}: {
  title: string
  /** The side menu's button at the top left, as on New and Library. */
  menu?: boolean
  /** The shape of what is coming: shelves of covers (Home, New) or rows in a card (Library). */
  shape?: "shelves" | "rows"
}) {
  const statusBarStyle = useStatusBarStyle()
  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
      >
        <SectionSwitch current="podcasts" />
        {/* Plain blocks, not the shimmering skeleton: they are gone within half a second. */}
        <View
          className="px-safe-or-4 plus:px-safe-or-5 gap-3 pt-4"
          accessibilityLabel="Loading"
        >
          <View className="bg-secondary h-5 w-40 rounded-md" />
          {shape === "shelves" ? (
            <View className="flex-row gap-3">
              <View className="bg-secondary aspect-square flex-1 rounded-2xl" />
              <View className="bg-secondary aspect-square flex-1 rounded-2xl" />
            </View>
          ) : (
            <View className="bg-secondary gap-4 rounded-3xl p-4">
              {[0, 1, 2, 3].map((row) => (
                <View key={row} className="flex-row items-center gap-3">
                  <View className="bg-background size-12 rounded-lg" />
                  <View className="bg-background h-4 flex-1 rounded-md" />
                </View>
              ))}
            </View>
          )}
        </View>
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
