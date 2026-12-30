import { Tabs, router, useGlobalSearchParams, usePathname } from "expo-router"
import { useEffect, useState } from "react"
import { View } from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"
import { SafeAreaListener } from "react-native-safe-area-context"

import { Segments } from "@/apple-look/Segments"
import { ReaderSheet } from "@/apple-look/reader/ReaderSheet"
import { contentsPages } from "@/apple-look/reader/contentsPages"
import { NavigationReturnControl } from "@/components/toolbarItems/navigation/NavigationReturnControl"
import {
  type NavigationMenuTab,
  getNavigationMenuTabFromPathname,
  setLastNavigationMenuTab,
} from "@/components/toolbarItems/navigation/navigationMenuSessionState"
import { useReaderFormSheetHeight } from "@/components/toolbarItems/readerFormSheetLayout"
import { type UUID } from "@/uuid"

type NavigationMenuParams = {
  uuid?: UUID
  format?: "readaloud" | "ebook" | "audiobook"
  mode?: "text" | "audio"
}

export default function NavigationMenuLayout() {
  const params = useGlobalSearchParams<NavigationMenuParams>()
  const pathname = usePathname()
  const height = useReaderFormSheetHeight()
  // The keyboard pushes the sheet up, under the clock of a closed iPhone Duo.
  const pushedUp = useKeyboardState((state) => state.isVisible)
  const [strip, setStrip] = useState(0)
  const clock = pushedUp ? strip : 0
  const tab = getNavigationMenuTabFromPathname(pathname)
  // Pages without a button of their own: the chapters lead to the recap, the reader to Ask.
  const isRecap = pathname.endsWith("/previously")
  const isAsk = pathname.endsWith("/ask")

  useEffect(() => {
    if (tab) {
      setLastNavigationMenuTab(tab)
    }
  }, [tab])

  const show = (page: NavigationMenuTab) => {
    router.navigate({ pathname: `/navigation-menu/${page}`, params })
  }

  return (
    <ReaderSheet
      title={isRecap ? "Previously" : isAsk ? "Ask Anything" : "Contents"}
      onBack={
        isRecap
          ? () => {
              show("toc")
            }
          : undefined
      }
      height={height}
      overPages={params.mode !== "audio"}
    >
      {isRecap || isAsk ? null : (
        <View
          className="px-4 pt-1 pb-3"
          style={clock > 0 && { paddingRight: clock }}
        >
          <Segments
            items={contentsPages(params.format)}
            chosen={tab ?? "toc"}
            onChoose={show}
            label="Contents"
            byWords
          />
        </View>
      )}
      <NavigationReturnControl
        bookUuid={params.uuid}
        strip={clock}
        onReturn={() => router.dismiss()}
      />
      <SafeAreaListener
        onChange={({ insets }) => {
          setStrip(insets.right)
        }}
      >
        <Tabs
          safeAreaInsets={{ bottom: 0 }}
          tabBar={() => null}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: "transparent" },
          }}
        >
          {/* The router draws only the pages that are named here, and an empty sheet without. */}
          <Tabs.Screen name="toc" />
          <Tabs.Screen name="bookmarks" />
          <Tabs.Screen name="highlights" />
          <Tabs.Screen name="search" />
          <Tabs.Screen name="previously" />
          <Tabs.Screen name="ask" />
        </Tabs>
      </SafeAreaListener>
    </ReaderSheet>
  )
}
