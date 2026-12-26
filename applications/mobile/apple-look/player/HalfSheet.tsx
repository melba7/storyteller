// LOFI-FORK: iOS's own half sheet, for the speed, the sleep timer, the sounds and the reading
// settings (see FORK.md).
import { type ComponentProps, type ReactNode } from "react"
import { View, useWindowDimensions } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { SheetGroups } from "@/apple-look/GroupedList"
import { SheetTop, useSheetFrame } from "@/apple-look/SheetTop"
import { SheetTheme } from "@/apple-look/reader/SheetTheme"
import {
  readerFormSheetBottomPadding,
  useReaderFormSheetBottomInset,
} from "@/components/toolbarItems/readerFormSheetLayout"

/** So much of the window what is in a sheet takes at most. It scrolls from there on. */
const HIGHEST = 0.86

/**
 * The page of a route that iOS shows as a sheet. The sheet is as high as what is in it, so the page
 * behind stays in sight. `onBack` makes a way back of the round button, for a page inside the sheet.
 */
export function HalfSheet(props: ComponentProps<typeof Sheet>) {
  return (
    <SheetTheme>
      <Sheet {...props} />
    </SheetTheme>
  )
}

function Sheet({
  title,
  onBack,
  highest = HIGHEST,
  children,
}: {
  title: string
  onBack?: (() => void) | undefined
  /** A smaller part of the window for a long page that must leave the page behind in sight. */
  highest?: number
  children: ReactNode
}) {
  const window = useWindowDimensions()
  const bottomInset = useReaderFormSheetBottomInset()
  const { full, height, sides } = useSheetFrame(undefined, true)
  return (
    <View
      className="bg-sheet overflow-hidden"
      style={{
        height,
        marginBottom: -bottomInset,
        paddingBottom: full ? 0 : bottomInset,
        ...sides,
      }}
    >
      <SheetTop title={title} onBack={onBack} />
      <ScrollView
        className="shrink"
        style={full ? undefined : { maxHeight: window.height * highest }}
        contentContainerClassName="px-4"
        contentContainerStyle={{
          paddingBottom: full ? bottomInset : readerFormSheetBottomPadding,
        }}
        alwaysBounceVertical={false}
        // A first tap reaches a button beside a field, and does not only put the keyboard away.
        keyboardShouldPersistTaps="handled"
        // iOS lifts a sheet over the keyboard, but not one that fills a phone on its side.
        automaticallyAdjustKeyboardInsets={full}
      >
        {/* On an open iPhone Duo the sheet is 651 wide: a value would stand far from its name. */}
        <View className="mx-auto w-full max-w-[480px]">
          <SheetGroups>{children}</SheetGroups>
        </View>
      </ScrollView>
    </View>
  )
}
