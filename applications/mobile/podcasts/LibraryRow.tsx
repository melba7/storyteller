// LOFI-FORK: one link of a Library, in both halves of the app (see FORK.md).
import { ChevronRight } from "lucide-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { type Symbol } from "@/apple-look/Buttons"
import { useBigRows } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"

import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"

/** How high a link is. Larger words make it higher. */
export const LINK_HEIGHT = 54

/**
 * How wide the column of its symbol is, how large the symbol and the chevron are, and where a plain
 * row's words start, and with them the line under it. The symbols grow with very large words.
 */
const LOOK = { column: 26, symbol: 21, arrow: 13, words: 43 }
const BIG_LOOK = { column: 36, symbol: 30, arrow: 18, words: 53 }
/** A capsule's own: what it keeps free at its ends, after the symbol, and before the count. */
const CAPSULE = { left: 20, right: 20, after: 12, count: 12, before: 10 }
/** A size smaller, where the page is narrow for it: its symbol stands in the middle of the round end. */
const SMALL = { left: 15, right: 16, after: 9, count: 8, before: 8 }
const SMALL_LOOK = { ...LOOK, column: 24, symbol: 19, arrow: 12 }

/** How far the ground of the chosen row reaches past its words, so that these stay in line. */
const CHOSEN_REACH = 12

export interface LibraryLink {
  /** Its name, by which a page says which one is chosen. */
  id: string
  symbol: Symbol
  title: string
  /** Shown in grey before the chevron; nothing when it is null. */
  count?: number | string | null | undefined
  /** What VoiceOver reads; the title and the count when it is left out. */
  label?: string | undefined
  onPress?: () => void
}

/**
 * One link: a purple symbol, the word, a quiet count and a chevron. `row` is a plain row with a line
 * under it that starts at the word. `capsule` is what stands beside others where there is room for
 * them, and `small` is one a size smaller. On the open phone the row of the list at the right is
 * `chosen`: a quiet ground lies behind it.
 */
export function LibraryRow({
  symbol,
  title,
  count,
  label,
  onPress,
  shape = "row",
  chosen = false,
  line = true,
}: Omit<LibraryLink, "id"> & {
  shape?: "row" | "capsule" | "small"
  chosen?: boolean
  line?: boolean
}) {
  const [accent, quiet] = useCSSVariable([
    "--color-primary",
    "--color-muted-foreground",
  ]) as string[]
  const shown = count === null || count === undefined ? "" : String(count)
  const small = shape === "small"
  const capsule = shape !== "row"
  const big = useBigRows()
  const look = small ? SMALL_LOOK : big ? BIG_LOOK : LOOK
  const room = small ? SMALL : CAPSULE
  const type = small ? "second" : "body"
  return (
    <PressableScale
      size="row"
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={label ?? (shown ? `${title}, ${shown}` : title)}
      {...(onPress ? { onPress } : {})}
    >
      <View
        className="flex-row items-center"
        style={{
          minHeight: LINK_HEIGHT,
          paddingLeft: capsule ? room.left : 0,
          paddingRight: capsule ? room.right : 0,
        }}
      >
        {capsule || chosen ? (
          <View
            pointerEvents="none"
            className="bg-secondary absolute rounded-full"
            style={{
              top: capsule ? 0 : 3,
              bottom: capsule ? 0 : 3,
              left: capsule ? 0 : -CHOSEN_REACH,
              right: capsule ? 0 : -CHOSEN_REACH,
            }}
          />
        ) : null}
        <View
          className="items-center"
          style={{
            width: look.column,
            marginRight: capsule ? room.after : look.words - look.column,
          }}
        >
          <SFIcon {...symbol} size={look.symbol} color={accent} />
        </View>
        {/* Two lines fit into a capsule without making it higher than the one beside it. */}
        <Text
          variant={type}
          className={capsule ? "flex-1 py-[3px]" : "flex-1 py-3"}
          numberOfLines={2}
        >
          {title}
        </Text>
        {shown ? (
          <Text
            variant={type}
            className="text-muted-foreground"
            style={{ fontVariant: ["tabular-nums"], paddingLeft: room.count }}
          >
            {shown}
          </Text>
        ) : null}
        <View style={{ paddingLeft: room.before }}>
          <SFIcon
            name="chevron.right"
            fallback={ChevronRight}
            size={look.arrow}
            color={quiet}
          />
        </View>
        {line && !capsule ? (
          <View
            pointerEvents="none"
            className="bg-border absolute right-0 bottom-0 h-px"
            style={{ left: look.words }}
          />
        ) : null}
      </View>
    </PressableScale>
  )
}
