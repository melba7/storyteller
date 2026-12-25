// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useSegments, useTheme } from "expo-router"
import { NativeTabs } from "expo-router/native-tabs"
import { useEffect } from "react"
import { useCSSVariable } from "uniwind"

import { InTabs } from "@/apple-look/InTabs"
import { TabsToast } from "@/apple-look/TabsToast"
import { WindowFrame } from "@/apple-look/WindowFrame"
import { useMiniNow } from "@/apple-look/mini/playedLast"
import { useContinue } from "@/lofi/continueListening"
import { rememberTabFrom } from "@/modules/podcasts/lastTab"
import { MiniPlayerContent } from "@/podcasts/MiniPlayer"

/**
 * The app's one tab bar (iOS 26's native one), for Books and for Podcasts. It shrinks when a list
 * scrolls down. The one mini player, with the book or the episode that was played last, sits in the
 * bar's accessory, above the tabs. Each tab (Home, New,
 * Library and the system's Search) has a stack of its own, and the switch "Books | Podcasts"
 * changes the first page of all four (podcasts/TabStack.tsx). The icons and labels take the theme's
 * colours (the label colour when not selected, as in Apple Podcasts). iOS draws the glass itself,
 * light or dark with the theme: NativeTabs has no prop of its own for that, so it is handed to the
 * native tab bar, and the menus and the keyboard over the tabs follow it too.
 */
export default function PodcastTabsLayout() {
  const mini = useMiniNow()
  useContinue()
  const tint = useCSSVariable("--color-primary") as string
  const label = useCSSVariable("--color-foreground") as string
  const { dark } = useTheme()
  // The player is a modal over the tabs, so it asks this module which tab you were in.
  const segments = useSegments()
  useEffect(() => rememberTabFrom(segments), [segments])
  return (
    <InTabs value>
      <WindowFrame>
        <NativeTabs
          tintColor={tint}
          minimizeBehavior="onScrollDown"
          iconColor={{ default: label, selected: tint }}
          labelStyle={{ default: { color: label }, selected: { color: tint } }}
          unstable_nativeProps={{ colorScheme: dark ? "dark" : "light" }}
        >
          <NativeTabs.Trigger name="(home)">
            <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="house.fill" />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="(new)">
            <NativeTabs.Trigger.Label>New</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="square.grid.2x2.fill" />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="(library)">
            <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="square.stack.fill" />
          </NativeTabs.Trigger>
          {/* A tap on it opens the page, not the keyboard: with both, iOS puts the tab in a circle of
            its own, which can cover half the screen when an iPhone Duo is opened. */}
          <NativeTabs.Trigger
            name="(search)"
            role="search"
            disableAutomaticSearchActivation
          >
            <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="magnifyingglass" />
          </NativeTabs.Trigger>
          {mini ? (
            <NativeTabs.BottomAccessory>
              <MiniPlayerContent now={mini} />
            </NativeTabs.BottomAccessory>
          ) : null}
        </NativeTabs>
      </WindowFrame>
      <TabsToast />
    </InTabs>
  )
}
