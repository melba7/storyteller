import { useNavigation } from "expo-router"
import { useEffect } from "react"
import { Platform, View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { SheetTop, useSheetFrame } from "@/apple-look/SheetTop"
import Footnote from "@/components/Footnote"
import {
  useReaderFormSheetBottomInset,
  useReaderFormSheetHeight,
} from "@/components/toolbarItems/readerFormSheetLayout"
import { PortalHost } from "@/components/ui/portal-context"
import { useColorTheme } from "@/hooks/useColorTheme"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"

export default function FootnoteScreen() {
  const { foreground } = useColorTheme()
  const footnoteContent = useAppSelector(
    (state) => state.bookshelf.footnoteContent,
  )
  const { height, top, sides } = useSheetFrame(undefined)
  const tallest = useReaderFormSheetHeight()
  const bottomInset = useReaderFormSheetBottomInset()
  const dispatch = useAppDispatch()
  const navigation = useNavigation()

  useEffect(() => {
    const unsubscribe = navigation.addListener("removed", () => {
      dispatch(bookshelfSlice.actions.footnoteClosed())
    })

    return () => queueMicrotask(unsubscribe)
  }, [dispatch, navigation])

  if (!footnoteContent) return null

  return (
    <View
      className="bg-background overflow-hidden"
      style={{ height, marginBottom: -bottomInset, ...sides }}
    >
      <SheetTop />
      <PortalHost>
        <ScrollView
          // Without this a long note was as high as its words, so its end was below the screen.
          style={{ maxHeight: (height ?? tallest) - top }}
          contentContainerClassName="px-6 pb-20"
        >
          <View>
            <Footnote
              footnote={
                Platform.OS === "ios"
                  ? footnoteContent.replaceAll(/"/g, '\\"')
                  : footnoteContent
              }
              textColor={foreground}
              // The page around it scrolls: a web view that can keeps the finger for itself.
              dom={{ matchContents: true, scrollEnabled: false }}
            />
          </View>
        </ScrollView>
      </PortalHost>
    </View>
  )
}
