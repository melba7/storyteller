// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { ChevronDown, ChevronUp, Search, X } from "lucide-react-native"
import type { ReactNode } from "react"
import { TextInput, View } from "react-native"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

import { PressableScale } from "./PressableScale"
import { useSheet } from "./playerSheetContext"

/**
 * The transcript's top row: the page's Close button (`leading`), the search field and, while
 * there is a search, how many lines match with buttons for the previous and the next one. On a
 * narrow page or with large text (`twoLines`, from the page's frame) the counter and the buttons
 * are on a second line under the field, so the field keeps room to type in.
 */
export function TranscriptSearchRow({
  leading,
  query,
  onQuery,
  matches,
  current,
  onStep,
  twoLines = false,
}: {
  leading?: ReactNode
  query: string
  onQuery: (query: string) => void
  /** The indexes of the matching lines, and the one being looked at. */
  matches: readonly number[]
  current: number | null
  onStep: (direction: 1 | -1) => void
  /** The counter and the buttons go on a second line under the field. */
  twoLines?: boolean
}) {
  const sheet = useSheet()
  const controls =
    query.trim() !== "" ? (
      <>
        <Text
          className="min-w-12 text-center text-sm"
          style={{ color: sheet.muted }}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          accessibilityLiveRegion="polite"
        >
          {matches.length === 0
            ? "None"
            : `${Math.max(0, matches.indexOf(current ?? -1)) + 1} of ${matches.length}`}
        </Text>
        <PressableScale
          haptic="pick"
          accessibilityRole="button"
          accessibilityLabel="Previous match"
          disabled={matches.length === 0}
          onPress={() => onStep(-1)}
        >
          <View className="size-10 items-center justify-center">
            <Icon as={ChevronUp} size={24} color={sheet.ink} />
          </View>
        </PressableScale>
        <PressableScale
          haptic="pick"
          accessibilityRole="button"
          accessibilityLabel="Next match"
          disabled={matches.length === 0}
          onPress={() => onStep(1)}
        >
          <View className="size-10 items-center justify-center">
            <Icon as={ChevronDown} size={24} color={sheet.ink} />
          </View>
        </PressableScale>
      </>
    ) : null
  return (
    <View className="pb-2">
      <View className="flex-row items-center gap-2">
        {leading}
        {/* At least 160 pt wide: the page's frame chooses two lines before the field gets less. */}
        <View
          className="min-w-40 flex-1 flex-row items-center gap-2 rounded-full px-3"
          style={{ backgroundColor: sheet.rest }}
        >
          <Icon as={Search} size={16} color={sheet.quiet} />
          <TextInput
            className="min-h-11 flex-1 text-base leading-5"
            style={{ color: sheet.ink }}
            placeholder="Search the transcript"
            placeholderTextColor={sheet.quiet}
            // Larger, iOS shrinks the placeholder to fit and it sinks to the field's lower edge.
            maxFontSizeMultiplier={1.5}
            value={query}
            onChangeText={onQuery}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="Search the transcript"
          />
          {query !== "" ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Clear the search"
              onPress={() => onQuery("")}
              hitSlop={8}
            >
              <Icon as={X} size={16} color={sheet.quiet} />
            </PressableScale>
          ) : null}
        </View>
        {twoLines ? null : controls}
      </View>
      {twoLines && controls ? (
        <View className="flex-row items-center justify-end gap-2 pt-1">
          {controls}
        </View>
      ) : null}
    </View>
  )
}
