// LOFI-FORK: the contents sheet's Search tab (see FORK.md).
import { router, useGlobalSearchParams } from "expo-router"
import { View } from "react-native"

import { SearchInBook } from "@/lofi/SearchInBook"
import { type UUID } from "@/uuid"

type NavigationMenuParams = {
  uuid?: UUID
  format?: "readaloud" | "ebook"
}

export default function SearchInBookScreen() {
  const { uuid, format = "readaloud" } =
    useGlobalSearchParams<NavigationMenuParams>()

  return (
    <View className="bg-background flex-1">
      <SearchInBook
        bookUuid={uuid}
        format={format}
        onClose={() => {
          router.dismiss()
        }}
      />
    </View>
  )
}
