import { useGlobalSearchParams } from "expo-router"
import { View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { GroupedGround } from "@/apple-look/GroupedList"
import { SheetTop, useSheetFrame } from "@/apple-look/SheetTop"
import { ReadingSettings } from "@/components/ReadingSettings"
import {
  readerFormSheetBottomPadding,
  useReaderFormSheetBottomInset,
  useReaderFormSheetHeight,
} from "@/components/toolbarItems/readerFormSheetLayout"
import { type UUID } from "@/uuid"

type ReadingSettingsParams = {
  uuid?: UUID
}

export default function ReadingSettingsScreen() {
  const { uuid } = useGlobalSearchParams<ReadingSettingsParams>()
  const { height, top, sides } = useSheetFrame(useReaderFormSheetHeight())
  const bottomInset = useReaderFormSheetBottomInset()
  const scrollHeight = height - top - readerFormSheetBottomPadding - bottomInset

  return (
    <View
      className="bg-background overflow-hidden"
      style={{ height, marginBottom: -bottomInset, ...sides }}
    >
      <GroupedGround />
      <SheetTop />
      <ScrollView
        style={{ height: scrollHeight }}
        contentContainerClassName="px-4 pb-20"
      >
        <ReadingSettings {...(uuid ? { bookUuid: uuid } : {})} />
      </ScrollView>
    </View>
  )
}
