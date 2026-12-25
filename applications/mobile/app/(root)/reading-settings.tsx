import { useGlobalSearchParams } from "expo-router"
import { useState } from "react"
import { ScrollView } from "react-native-gesture-handler"

import { MoreReading, ReadingPanel } from "@/apple-look/reader/ReadingPanel"
import { ReaderSheet } from "@/apple-look/reader/ReaderSheet"
import {
  useReaderFormSheetHeight,
  useReaderFormSheetScrollPaddingBottom,
} from "@/components/toolbarItems/readerFormSheetLayout"
import { type UUID } from "@/uuid"

type ReadingSettingsParams = {
  uuid?: UUID
}

export default function ReadingSettingsScreen() {
  const { uuid } = useGlobalSearchParams<ReadingSettingsParams>()
  const [more, setMore] = useState(false)
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()

  return (
    <ReaderSheet
      title={more ? "More" : "Reading Settings"}
      onBack={more ? () => setMore(false) : undefined}
      height={useReaderFormSheetHeight()}
    >
      <ScrollView
        // Each of the two pages starts at its top.
        key={String(more)}
        className="flex-1"
        contentContainerClassName="px-4"
        contentContainerStyle={{ paddingBottom }}
      >
        {more ? (
          <MoreReading bookUuid={uuid} />
        ) : (
          <ReadingPanel
            bookUuid={uuid}
            onMore={() => {
              setMore(true)
            }}
          />
        )}
      </ScrollView>
    </ReaderSheet>
  )
}
