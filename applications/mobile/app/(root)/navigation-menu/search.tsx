// LOFI-FORK: the contents sheet's Search tab (see FORK.md).
import { router, useGlobalSearchParams } from "expo-router"
import { useState } from "react"
import { SafeAreaListener } from "react-native-safe-area-context"

import { SearchInBook } from "@/lofi/SearchInBook"
import { type UUID } from "@/uuid"

type NavigationMenuParams = {
  uuid?: UUID
  format?: "readaloud" | "ebook"
}

export default function SearchInBookScreen() {
  const { uuid, format = "readaloud" } =
    useGlobalSearchParams<NavigationMenuParams>()
  const [strip, setStrip] = useState(0)

  return (
    <SafeAreaListener
      onChange={({ insets }) => {
        setStrip(insets.right)
      }}
    >
      <SearchInBook
        bookUuid={uuid}
        format={format}
        strip={strip}
        onClose={() => {
          router.dismiss()
        }}
      />
    </SafeAreaListener>
  )
}
