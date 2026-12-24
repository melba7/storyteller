import { Tabs, router, useGlobalSearchParams, usePathname } from "expo-router"
import { Bookmark, Highlighter, ListTree, Search } from "lucide-react-native"
import { useEffect, useState } from "react"
import { View } from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"
import { SafeAreaListener } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { SheetTop, useSheetFrame } from "@/apple-look/SheetTop"
import { NavigationReturnControl } from "@/components/toolbarItems/navigation/NavigationReturnControl"
import {
  getNavigationMenuTabFromPathname,
  setLastNavigationMenuTab,
} from "@/components/toolbarItems/navigation/navigationMenuSessionState"
import {
  readerFormSheetTabBarHeight,
  useReaderFormSheetBottomInset,
  useReaderFormSheetHeight,
} from "@/components/toolbarItems/readerFormSheetLayout"
import { Icon } from "@/components/ui/icon"
import { type UUID } from "@/uuid"

type NavigationMenuParams = {
  uuid?: UUID
  format?: "readaloud" | "ebook" | "audiobook"
  mode?: "text" | "audio"
}

export default function NavigationMenuLayout() {
  const params = useGlobalSearchParams<NavigationMenuParams>()
  const pathname = usePathname()
  const { height, sides } = useSheetFrame(useReaderFormSheetHeight())
  const bottomInset = useReaderFormSheetBottomInset()
  // The keyboard pushes the sheet up, under the clock of a closed iPhone Duo.
  const pushedUp = useKeyboardState((state) => state.isVisible)
  const [strip, setStrip] = useState(0)
  const background = useCSSVariable("--color-background") as string
  const border = useCSSVariable("--color-border") as string
  const primary = useCSSVariable("--color-primary") as string
  const mutedForeground = useCSSVariable("--color-muted-foreground") as string

  useEffect(() => {
    const tab = getNavigationMenuTabFromPathname(pathname)

    if (tab) {
      setLastNavigationMenuTab(tab)
    }
  }, [pathname])

  // "Previously" is one of these pages without a button, so the buttons are counted here.
  const buttons = params.format === "audiobook" ? 3 : 4
  const spoken = (title: string, place: number) =>
    `${title}, tab, ${place} of ${buttons}`

  const navigateToTab =
    (name: "toc" | "bookmarks" | "highlights" | "search") =>
    (event: { preventDefault: () => void }) => {
      event.preventDefault()
      router.navigate({ pathname: `/navigation-menu/${name}`, params })
    }

  return (
    <View
      className="bg-background overflow-hidden"
      style={{ height, marginBottom: -bottomInset, ...sides }}
    >
      <SheetTop />
      <NavigationReturnControl
        bookUuid={params.uuid}
        strip={pushedUp ? strip : 0}
        onReturn={() => router.dismiss()}
      />
      <SafeAreaListener
        onChange={({ insets }) => {
          setStrip(insets.right)
        }}
      >
        <Tabs
          safeAreaInsets={{ bottom: 0 }}
          screenOptions={{
            headerShown: false,
            tabBarPosition: "top",
            tabBarShowLabel: true,
            // On a closed iPhone Duo the sheet is wider than high. Beside the icons the four
            // names were cut off there.
            tabBarLabelPosition: "below-icon",
            tabBarActiveTintColor: primary,
            tabBarInactiveTintColor: mutedForeground,
            tabBarStyle: {
              backgroundColor: background,
              borderBottomColor: border,
              borderBottomWidth: 1,
              borderTopWidth: 0,
              elevation: 0,
              height: readerFormSheetTabBarHeight,
              // The whole width: by itself the bar keeps the strip of a closed iPhone Duo free on
              // both sides, and in bold text two of the names touched each other.
              paddingLeft: 0,
              paddingRight: pushedUp ? strip : 0,
              paddingTop: 0,
              shadowOpacity: 0,
            },
            tabBarItemStyle: {
              height: readerFormSheetTabBarHeight,
              paddingBottom: 5,
              paddingTop: 4,
            },
            tabBarIconStyle: {
              height: 20,
              marginBottom: 1,
              marginTop: 0,
            },
            tabBarLabelStyle: {
              fontSize: 12,
              fontWeight: "600",
              lineHeight: 14,
              // Into the button's own padding, which "Bookmarks" needs in large text.
              marginHorizontal: -5,
            },
          }}
        >
          <Tabs.Screen
            name="toc"
            listeners={{ tabPress: navigateToTab("toc") }}
            options={{
              title: "Contents",
              tabBarAccessibilityLabel: spoken("Contents", 1),
              tabBarIcon: ({ color, focused }) => (
                <Icon
                  as={ListTree}
                  color={color}
                  size={focused ? 20 : 19}
                  strokeWidth={focused ? 2.5 : 2}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="bookmarks"
            listeners={{ tabPress: navigateToTab("bookmarks") }}
            options={{
              title: "Bookmarks",
              tabBarAccessibilityLabel: spoken("Bookmarks", 2),
              tabBarIcon: ({ color, focused }) => (
                <Icon
                  as={Bookmark}
                  color={color}
                  size={focused ? 20 : 19}
                  strokeWidth={focused ? 2.5 : 2}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="highlights"
            listeners={{ tabPress: navigateToTab("highlights") }}
            options={{
              title: "Highlights",
              tabBarAccessibilityLabel: spoken("Highlights", 3),
              tabBarIcon: ({ color, focused }) => (
                <Icon
                  as={Highlighter}
                  color={color}
                  size={focused ? 20 : 19}
                  strokeWidth={focused ? 2.5 : 2}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="search"
            listeners={{ tabPress: navigateToTab("search") }}
            options={{
              title: "Search",
              tabBarAccessibilityLabel: spoken("Search", 4),
              // An audiobook has no words to search in.
              ...(params.format === "audiobook" ? { href: null } : {}),
              tabBarIcon: ({ color, focused }) => (
                <Icon
                  as={Search}
                  color={color}
                  size={focused ? 20 : 19}
                  strokeWidth={focused ? 2.5 : 2}
                />
              ),
            }}
          />
          {/* With `href: null` the router would send it back to the first tab. */}
          <Tabs.Screen
            name="previously"
            options={{ tabBarItemStyle: { display: "none" } }}
          />
        </Tabs>
      </SafeAreaListener>
    </View>
  )
}
