import { useNavigation } from "expo-router"
import { useEffect } from "react"
import { Platform, View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { useSheetFrame } from "@/apple-look/SheetTop"
import { ReaderSheet } from "@/apple-look/reader/ReaderSheet"
import Footnote from "@/components/Footnote"
import {
  useReaderFormSheetHeight,
  useReaderFormSheetScrollPaddingBottom,
} from "@/components/toolbarItems/readerFormSheetLayout"
import { PortalHost } from "@/components/ui/portal-context"
import { useColorTheme } from "@/hooks/useColorTheme"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"

export default function FootnoteScreen() {
  const footnoteContent = useAppSelector(
    (state) => state.bookshelf.footnoteContent,
  )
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
    <ReaderSheet title="Footnote" height={undefined}>
      <Note content={footnoteContent} />
    </ReaderSheet>
  )
}

function Note({ content }: { content: string }) {
  // The ink of the reading theme, which is only known inside its sheet.
  const { foreground } = useColorTheme()
  const { height, top } = useSheetFrame(undefined, true)
  const tallest = useReaderFormSheetHeight()
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  return (
    <PortalHost>
      <ScrollView
        // Without this a long note was as high as its words, so its end was below the screen.
        style={{ maxHeight: (height ?? tallest) - top }}
        contentContainerClassName="px-5"
        contentContainerStyle={{ paddingBottom }}
      >
        <View>
          <Footnote
            footnote={
              Platform.OS === "ios" ? content.replaceAll(/"/g, '\\"') : content
            }
            textColor={foreground}
            // The page around it scrolls: a web view that can keeps the finger for itself.
            dom={{ matchContents: true, scrollEnabled: false }}
          />
        </View>
      </ScrollView>
    </PortalHost>
  )
}
