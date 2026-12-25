// LOFI-FORK: what the app noted down today (see FORK.md).
import * as FileSystem from "expo-file-system/legacy"
import { Stack } from "expo-router"
import * as Sharing from "expo-sharing"
import { ScrollText } from "lucide-react-native"
import { useEffect, useState } from "react"
import { Alert, FlatList } from "react-native"

import { Text } from "@/components/ui/text"
import { EmptyState } from "@/podcasts/EmptyState"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { groupedScreenClass } from "../GroupedList"
import { columnSides } from "./column"

function todaysLog() {
  const today = new Date()
  const name = `storyteller-${today.getDate()}-${today.getMonth() + 1}-${today.getFullYear()}.log`
  return { name, uri: `${FileSystem.documentDirectory}${name}` }
}

/** Today's log, read again every three seconds, the newest line at the end. */
export function LogPage() {
  const sides = columnSides(usePageFrame())
  const [lines, setLines] = useState<string[] | null>(null)

  useEffect(() => {
    let live = true
    async function read() {
      const { uri } = todaysLog()
      // The day's file is made by its first line, so a quiet day has none.
      const { exists } = await FileSystem.getInfoAsync(uri)
      const text = exists ? await FileSystem.readAsStringAsync(uri) : ""
      if (live) setLines(text.split("\n").filter((line) => line !== ""))
    }
    const quietly = () => void read().catch(() => {})
    quietly()
    const timer = setInterval(quietly, 3000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [])

  function clear() {
    Alert.alert("Clear today's log?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: () => {
          void FileSystem.writeAsStringAsync(todaysLog().uri, "")
          setLines([])
        },
      },
    ])
  }

  function share() {
    const { name, uri } = todaysLog()
    void Sharing.shareAsync(uri, {
      dialogTitle: name,
      mimeType: "text/plain",
      UTI: "public.log",
    })
  }

  const empty = !lines?.length
  return (
    <>
      <FlatList
        className={`flex-1 ${groupedScreenClass}`}
        contentContainerStyle={{ ...sides, paddingTop: 12, paddingBottom: 48 }}
        contentInsetAdjustmentBehavior="automatic"
        data={lines ?? []}
        keyExtractor={(_, index) => String(index)}
        ListEmptyComponent={
          // Not before the day's file is read, or the empty words would flash.
          lines ? (
            <EmptyState
              icon={ScrollText}
              title="Nothing Was Logged Today"
              body="What the app notes down shows up here."
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <Text variant="caption" className="pb-1.5" selectable>
            {item}
          </Text>
        )}
      />
      <ScreenBar
        title="Today's Log"
        right={
          <>
            <Stack.Toolbar.Button
              icon="square.and.arrow.up"
              accessibilityLabel="Share today's log"
              disabled={empty}
              onPress={share}
            />
            <Stack.Toolbar.Button
              icon="trash"
              accessibilityLabel="Clear today's log"
              disabled={empty}
              onPress={clear}
            />
          </>
        }
      />
    </>
  )
}
