// LOFI-FORK: the way to "Previously" from the contents sheet (see FORK.md).
import { router } from "expo-router"
import { ChevronRight, History } from "lucide-react-native"
import { useEffect, useState } from "react"
import { View } from "react-native"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { Podcasts } from "@/modules/podcasts/index"
import { type UUID } from "@/uuid"

/** Shown over the chapters of a book with words, on an iPhone whose own model can tell a recap. */
export function RecapRow({
  bookUuid,
  format,
  mode,
}: {
  bookUuid: UUID | undefined
  format: "readaloud" | "ebook" | "audiobook" | undefined
  mode: "text" | "audio" | undefined
}) {
  const [able, setAble] = useState(false)

  useEffect(() => {
    let gone = false
    Podcasts?.recapUnavailable().then(
      (why) => {
        if (!gone) setAble(why === null)
      },
      () => {},
    )
    return () => {
      gone = true
    }
  }, [])

  if (!able || !bookUuid || !format || format === "audiobook") return null

  return (
    <View>
      <Button
        variant="ghost"
        className="h-auto min-h-11 justify-start gap-3 rounded-none px-4 py-2.5 sm:h-auto"
        onPress={() => {
          router.navigate({
            pathname: "/navigation-menu/previously",
            params: { uuid: bookUuid, format, ...(mode ? { mode } : {}) },
          })
        }}
      >
        <Icon as={History} size={20} className="text-primary" />
        <View className="flex-1">
          <Text className="text-[17px] font-normal">Previously</Text>
          <Text className="text-muted-foreground text-[13px] font-normal">
            A short recap up to your place
          </Text>
        </View>
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      </Button>
      <View className="bg-border h-px" />
    </View>
  )
}
