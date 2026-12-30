// LOFI-FORK: "Ask anything" in the contents sheet (see FORK.md). It has no tab of its own.
import { router, useGlobalSearchParams } from "expo-router"
import { useState } from "react"
import { SafeAreaListener } from "react-native-safe-area-context"

import { AskAnything } from "@/lofi/AskAnything"
import { type UUID } from "@/uuid"

type NavigationMenuParams = {
  uuid?: UUID
  format?: "readaloud" | "ebook"
}

export default function AskAnythingScreen() {
  const { uuid, format = "readaloud" } =
    useGlobalSearchParams<NavigationMenuParams>()
  const [strip, setStrip] = useState(0)

  return (
    <SafeAreaListener
      onChange={({ insets }) => {
        setStrip(insets.right)
      }}
    >
      <AskAnything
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
