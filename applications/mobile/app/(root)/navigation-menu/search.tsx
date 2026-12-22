// LOFI-FORK: the contents sheet's Search tab (see FORK.md).
import { router, useGlobalSearchParams } from "expo-router"
import { View } from "react-native"

import { BookSearch } from "@/lofi/BookSearch"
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
      <BookSearch
        bookUuid={uuid}
        format={format}
        onClose={() => {
          router.dismiss()
        }}
      />
    </View>
  )
}
