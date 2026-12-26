// LOFI-FORK: what the app noted down today (see FORK.md).
import * as FileSystem from "expo-file-system/legacy"
import { Stack } from "expo-router"
import { useHeaderHeight } from "expo-router/react-navigation"
import * as Sharing from "expo-sharing"
import { ChevronDown, ScrollText } from "lucide-react-native"
import { useEffect, useState } from "react"
import { Alert, FlatList, Platform, Pressable, View } from "react-native"

import {
  SheetGroups,
  useGroupClass,
  useRowSymbols,
} from "@/apple-look/GroupedList"
import { useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/podcasts/EmptyState"
import { SFIcon } from "@/podcasts/SFIcon"

import { SettingsBar } from "./SettingsBar"
import { sheetColumn } from "./column"
import { type LogEntry, logEntries } from "./logEntries"

function todaysLog() {
  const today = new Date()
  const name = `storyteller-${today.getDate()}-${today.getMonth() + 1}-${today.getFullYear()}.log`
  return { name, uri: `${FileSystem.documentDirectory}${name}` }
}

/** Today's log, read again every three seconds, the newest entry first. */
export function LogPage() {
  const room = useWindowFrame()
  const above = useHeaderHeight()
  const [entries, setEntries] = useState<LogEntry[] | null>(null)

  useEffect(() => {
    let live = true
    async function read() {
      const { uri } = todaysLog()
      // The day's file is made by its first line, so a quiet day has none.
      const { exists } = await FileSystem.getInfoAsync(uri)
      const text = exists ? await FileSystem.readAsStringAsync(uri) : ""
      if (live) setEntries(logEntries(text))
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
    Alert.alert("Clear Today’s Log?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: () => {
          void FileSystem.writeAsStringAsync(todaysLog().uri, "")
          setEntries([])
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

  const empty = !entries?.length
  return (
    <SheetGroups>
      <FlatList
        className="bg-sheet flex-1"
        contentContainerStyle={{
          ...sheetColumn(room),
          minHeight: room.height - above,
          paddingTop: 8,
          paddingBottom: 48,
        }}
        contentInsetAdjustmentBehavior="automatic"
        data={entries ?? []}
        keyExtractor={({ key }) => String(key)}
        ListEmptyComponent={
          // Not before the day's file is read, or the empty words would flash.
          entries ? (
            <EmptyState
              icon={ScrollText}
              title="Nothing Was Logged Today"
              body="What the app notes down shows up here."
            />
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <Entry
            entry={item}
            first={index === 0}
            last={index === (entries?.length ?? 0) - 1}
          />
        )}
      />
      <SettingsBar
        title="Today’s Log"
        right={[
          <Stack.Toolbar.Button
            key="share"
            icon="square.and.arrow.up"
            accessibilityLabel="Share today’s log"
            disabled={empty}
            onPress={share}
          />,
          <Stack.Toolbar.Menu
            key="more"
            icon="ellipsis"
            accessibilityLabel="More"
          >
            <Stack.Toolbar.MenuAction
              icon="trash"
              destructive
              disabled={empty}
              onPress={clear}
            >
              Clear Log
            </Stack.Toolbar.MenuAction>
          </Stack.Toolbar.Menu>,
        ]}
      />
    </SheetGroups>
  )
}

/** Digits and letters of one width, for what was written by a program. */
const CODE = Platform.select({ ios: "ui-monospace", default: "monospace" })

/**
 * One entry as a row of a group: when, and one sentence. What else was noted down for it is folded
 * under it, and a tap opens it. A long log is a list, so each row brings its part of the box.
 */
function Entry({
  entry: { time, level, words, detail },
  first,
  last,
}: {
  entry: LogEntry
  first: boolean
  last: boolean
}) {
  const [open, setOpen] = useState(false)
  const { quiet } = useTone()
  const { arrow } = useRowSymbols()
  return (
    <View
      className={cn(
        useGroupClass(),
        !first && "rounded-t-none",
        !last && "rounded-b-none",
      )}
    >
      {first ? null : <View className="bg-border mx-5 h-px" />}
      <Pressable
        className={cn("gap-0.5 px-5 py-3", detail && "active:bg-foreground/10")}
        {...(detail
          ? {
              accessibilityRole: "button",
              accessibilityState: { expanded: open },
              onPress: () => setOpen(!open),
            }
          : { accessibilityRole: "text" })}
      >
        <View className="flex-row items-center justify-between">
          {time === null ? (
            <View />
          ) : (
            <Text variant="caption" className="text-muted-foreground">
              {time} ·{" "}
              <Text
                variant="caption"
                className={
                  level === "Error"
                    ? "text-destructive"
                    : "text-muted-foreground"
                }
              >
                {level}
              </Text>
            </Text>
          )}
          {detail ? (
            <SFIcon
              name={open ? "chevron.up" : "chevron.down"}
              size={arrow}
              weight="semibold"
              color={quiet}
              fallback={ChevronDown}
            />
          ) : null}
        </View>
        <Text variant="second" selectable>
          {words}
        </Text>
        {open ? (
          <Text
            variant="date"
            className="text-muted-foreground mt-1 font-normal"
            style={{ fontFamily: CODE }}
            selectable
          >
            {detail}
          </Text>
        ) : null}
      </Pressable>
    </View>
  )
}
