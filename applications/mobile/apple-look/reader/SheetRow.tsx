// LOFI-FORK: a row of the reader's contents (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { groupLineClass } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"

/** How far a row's words stand from the sheet's side, and a part's from its chapter. */
const SIDE = 20
const DEEPER = 16

/**
 * A chapter, a bookmark, a highlight: its name or its words, a quiet line under them, and what
 * `children` adds. A thin line that starts at the words stands under it. `depth` counts the parts of
 * a chapter, and `mark` is the colour of a highlight, as a bar beside its words.
 */
export function SheetRow({
  title,
  lines,
  line,
  mark,
  time,
  right,
  current = false,
  depth = 0,
  onPress,
  onRemove,
  children,
}: {
  title?: string | undefined
  /** The most lines the title can have. */
  lines?: number
  line?: string | null | undefined
  mark?: string
  /** How long a chapter is, at the right end as in the players' lists. */
  time?: string | undefined
  right?: ReactNode
  /** The place the reader is at. */
  current?: boolean
  depth?: number
  onPress: () => void
  /** What the button behind the row does, for VoiceOver: it cannot swipe the row aside. */
  onRemove?: () => void
  children?: ReactNode
}) {
  const inset = SIDE + depth * DEEPER
  return (
    <View>
      <Pressable
        className="active:bg-sheet-group min-h-14 flex-row items-center gap-3 py-2.5"
        style={{ paddingLeft: inset, paddingRight: SIDE }}
        accessibilityRole="button"
        accessibilityState={{ selected: current }}
        accessibilityActions={
          onRemove ? [{ name: "remove", label: "Delete" }] : undefined
        }
        onAccessibilityAction={onRemove}
        onPress={onPress}
      >
        {mark ? (
          <View
            className="w-1 self-stretch rounded-full"
            style={{ backgroundColor: mark }}
          />
        ) : null}
        <View className="flex-1 gap-1">
          {title ? (
            <Text
              variant={current ? "rowTitle" : "body"}
              className={current ? "text-primary" : ""}
              numberOfLines={lines}
            >
              {title}
            </Text>
          ) : null}
          {line ? (
            <Text variant="caption" className="text-muted-foreground">
              {line}
            </Text>
          ) : null}
          {children}
        </View>
        {time ? (
          <Text
            variant="caption"
            className="text-muted-foreground"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {time}
          </Text>
        ) : null}
        {right}
      </Pressable>
      <View
        className={cn("h-px", groupLineClass)}
        style={{ marginLeft: inset, marginRight: SIDE }}
      />
    </View>
  )
}
