import * as FileSystem from "expo-file-system/legacy"
import { useRouter } from "expo-router"
import * as Sharing from "expo-sharing"
import { ChevronDownIcon, ScrollTextIcon, ShareIcon } from "lucide-react-native"
import { useEffect, useState } from "react"
import { View } from "react-native"
import { FlatList } from "react-native-gesture-handler"

import { groupedScreenClass } from "@/apple-look/GroupedList"
import { SheetPage } from "@/apple-look/SheetPage"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { EmptyState } from "@/podcasts/EmptyState"

function getTodaysLogFilename() {
  const today = new Date()
  return `storyteller-${today.getDate()}-${today.getMonth() + 1}-${today.getFullYear()}.log`
}

function getTodaysLogUri() {
  return `${FileSystem.documentDirectory}${getTodaysLogFilename()}`
}

export default function LogModal() {
  const [logText, setLogText] = useState<string[] | null>(null)

  const router = useRouter()

  useEffect(() => {
    async function readLogText() {
      // The day's file is made by its first line, so a quiet day has none.
      const { exists } = await FileSystem.getInfoAsync(getTodaysLogUri())
      const text = exists
        ? await FileSystem.readAsStringAsync(getTodaysLogUri(), {
            encoding: "utf8",
          })
        : ""
      setLogText(text ? text.split("\n") : [])
    }

    const intervalId = setInterval(() => {
      readLogText()
    }, 3_000)

    readLogText()

    return () => {
      clearInterval(intervalId)
    }
  }, [])

  return (
    <SheetPage className={`android:pt-safe h-full ${groupedScreenClass}`}>
      <View className="w-full flex-row items-center justify-between px-4 pt-3">
        <Button
          accessibilityLabel="Close logs"
          variant="ghost"
          size="icon"
          onPress={() => {
            router.back()
          }}
        >
          <Icon as={ChevronDownIcon} size={24} />
        </Button>
        <Button
          accessibilityLabel="Clear today's log"
          variant="ghost"
          className="self-end"
          onPress={() => {
            FileSystem.writeAsStringAsync(getTodaysLogUri(), "")
            setLogText([])
          }}
        >
          <Text>Clear</Text>
        </Button>
      </View>
      <View className="justify-center">
        <Button
          accessibilityLabel="Share today's log"
          variant="ghost"
          disabled={!logText?.length}
          onPress={() => {
            Sharing.shareAsync(getTodaysLogUri(), {
              dialogTitle: getTodaysLogFilename(),
              mimeType: "text/plain",
              UTI: "public.log",
            })
          }}
        >
          <Icon as={ShareIcon} size={16} />
          <Text>Share</Text>
        </Button>
      </View>
      <FlatList
        className="bg-secondary mx-4 mb-4 grow rounded-3xl"
        contentContainerClassName="p-4"
        data={logText ?? []}
        ListEmptyComponent={
          logText ? (
            <EmptyState
              icon={ScrollTextIcon}
              title="Nothing was logged today"
              body="What the app notes down shows up here."
            />
          ) : undefined
        }
        renderItem={(item) => <Text className="text-[13px]">{item.item}</Text>}
      />
    </SheetPage>
  )
}
