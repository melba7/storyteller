// LOFI-FORK: iOS's own half sheet, for the speed, the sleep timer and the sounds (see FORK.md).
import { ChevronLeft } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View, useWindowDimensions } from "react-native"
import { ScrollView } from "react-native-gesture-handler"
import { useCSSVariable } from "uniwind"

import { SheetGroups } from "@/apple-look/GroupedList"
import { SheetTop, useSheetFrame } from "@/apple-look/SheetTop"
import {
  readerFormSheetBottomPadding,
  useReaderFormSheetBottomInset,
} from "@/components/toolbarItems/readerFormSheetLayout"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"

/** So much of the window a sheet takes at most. What is in it scrolls from there on. */
const HIGHEST = 0.86

/**
 * The page of a route that iOS shows as a sheet. The sheet is as high as what is in it, so the page
 * behind stays in sight. `onBack` puts a way back before the title, for a page inside the sheet.
 */
export function HalfSheet({
  title,
  onBack,
  children,
}: {
  title: string
  onBack?: (() => void) | undefined
  children: ReactNode
}) {
  const window = useWindowDimensions()
  const bottomInset = useReaderFormSheetBottomInset()
  const { full, height, sides } = useSheetFrame(undefined)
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
      <SheetTop />
      <SheetTitle title={title} onBack={onBack} />
      <ScrollView
        className="shrink"
        style={full ? undefined : { maxHeight: window.height * HIGHEST }}
        contentContainerClassName="px-4"
        contentContainerStyle={{
          paddingBottom: full ? bottomInset : readerFormSheetBottomPadding,
        }}
        alwaysBounceVertical={false}
      >
        <SheetGroups>{children}</SheetGroups>
      </ScrollView>
    </View>
  )
}

function SheetTitle({
  title,
  onBack,
}: {
  title: string
  onBack: (() => void) | undefined
}) {
  const tint = useCSSVariable("--color-primary") as string
  return (
    <View className="min-h-11 items-center justify-center px-14">
      <Text
        variant="rowTitle"
        accessibilityRole="header"
        className="text-center"
        numberOfLines={1}
        maxFontSizeMultiplier={1.4}
      >
        {title}
      </Text>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="absolute top-0 left-2 size-11 items-center justify-center active:opacity-60"
          onPress={onBack}
        >
          <SFIcon
            name="chevron.backward"
            size={20}
            color={tint}
            fallback={ChevronLeft}
          />
        </Pressable>
      ) : null}
    </View>
  )
}
