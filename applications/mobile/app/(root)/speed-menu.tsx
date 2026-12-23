import { useGlobalSearchParams } from "expo-router"
import { View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { GroupedGround } from "@/apple-look/GroupedList"
import { SheetTop, useSheetFrame } from "@/apple-look/SheetTop"
import { SpeedMenuContent } from "@/components/toolbarItems/SpeedItem"
import {
  readerFormSheetBottomPadding,
  useReaderFormSheetBottomInset,
} from "@/components/toolbarItems/readerFormSheetLayout"
import { type UUID } from "@/uuid"

type SpeedMenuParams = {
  uuid?: UUID
}

export default function SpeedMenuScreen() {
  const { uuid } = useGlobalSearchParams<SpeedMenuParams>()
  const bottomInset = useReaderFormSheetBottomInset()
  const { full, height, sides } = useSheetFrame(undefined)
  const content = (
    <>
      <SpeedMenuContent bookUuid={uuid} />
      <View style={{ height: readerFormSheetBottomPadding }} />
    </>
  )

  return (
    <View
      className="bg-background overflow-hidden"
      style={{
        height,
        marginBottom: -bottomInset,
        paddingBottom: full ? 0 : bottomInset,
        ...sides,
      }}
    >
      <GroupedGround />
      <SheetTop />
      {full ? (
        <ScrollView contentContainerStyle={{ paddingBottom: bottomInset }}>
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </View>
  )
}
