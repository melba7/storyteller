// LOFI-FORK: "Previously" in the contents sheet (see FORK.md). It has no tab of its own.
import { useGlobalSearchParams } from "expo-router"
import { View } from "react-native"

import { BookRecap } from "@/lofi/BookRecap"
import { type UUID } from "@/uuid"

type NavigationMenuParams = {
  uuid?: UUID
  format?: "readaloud" | "ebook"
}

export default function PreviouslyScreen() {
  const { uuid, format = "readaloud" } =
    useGlobalSearchParams<NavigationMenuParams>()

  return (
    <View className="bg-background flex-1">
      <BookRecap bookUuid={uuid} format={format} />
    </View>
  )
}
