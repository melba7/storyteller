// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { ChevronDown, ChevronUp, Search, X } from "lucide-react-native"
import type { ReactNode } from "react"
import { Pressable, TextInput, View } from "react-native"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

import { useSheet } from "./playerSheetContext"

/**
 * The transcript's top row: the page's Close button (`leading`), the search field and, while
 * there is a search, how many lines match with buttons for the previous and the next one.
 */
export function TranscriptSearchRow({
  leading,
  query,
  onQuery,
  matches,
  current,
  onStep,
}: {
  leading?: ReactNode
  query: string
  onQuery: (query: string) => void
  /** The indexes of the matching lines, and the one being looked at. */
  matches: readonly number[]
  current: number | null
  onStep: (direction: 1 | -1) => void
}) {
  const sheet = useSheet()
  return (
    <View className="flex-row items-center gap-2 pb-2">
      {leading}
      <View
        className="flex-1 flex-row items-center gap-2 rounded-full px-3"
        style={{ backgroundColor: sheet.rest }}
      >
        <Icon as={Search} size={16} color={sheet.muted} />
        <TextInput
          className="min-h-11 flex-1 text-base"
          style={{ color: sheet.ink }}
          placeholder="Search the transcript"
          placeholderTextColor={sheet.muted}
          value={query}
          onChangeText={onQuery}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel="Search the transcript"
        />
        {query !== "" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear the search"
            onPress={() => onQuery("")}
            hitSlop={8}
          >
            <Icon as={X} size={16} color={sheet.muted} />
          </Pressable>
        ) : null}
      </View>
      {query.trim() !== "" ? (
        <>
          <Text
            className="min-w-12 text-center text-sm"
            style={{ color: sheet.muted }}
            accessibilityLiveRegion="polite"
          >
            {matches.length === 0
              ? "None"
              : `${Math.max(0, matches.indexOf(current ?? -1)) + 1} of ${matches.length}`}
          </Text>
          <Pressable
            className="size-10 items-center justify-center active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel="Previous match"
            disabled={matches.length === 0}
            onPress={() => onStep(-1)}
          >
            <Icon as={ChevronUp} size={24} color={sheet.ink} />
          </Pressable>
          <Pressable
            className="size-10 items-center justify-center active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel="Next match"
            disabled={matches.length === 0}
            onPress={() => onStep(1)}
          >
            <Icon as={ChevronDown} size={24} color={sheet.ink} />
          </Pressable>
        </>
      ) : null}
    </View>
  )
}
