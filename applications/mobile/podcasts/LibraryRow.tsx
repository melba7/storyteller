// LOFI-FORK: one link of a Library, in both halves of the app (see FORK.md).
import { ChevronRight } from "lucide-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { type Symbol } from "@/apple-look/Buttons"
import { useBigRows } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"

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
  /** A menu that opens in place of a page. */
  menu?: { entries: TapMenuEntry[]; onSelect: (id: string) => void }
}

/**
 * One link: a purple symbol, the word, a quiet count and a chevron. `row` is a plain row with a line
 * under it that starts at the word. `capsule` is what stands in two columns where there is room for
 * them. On the open phone the row of the list at the right is `chosen`: a quiet ground lies behind it.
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
}: Omit<LibraryLink, "id" | "menu"> & {
  shape?: "row" | "capsule"
  chosen?: boolean
  line?: boolean
}) {
  const [accent, quiet] = useCSSVariable([
    "--color-primary",
    "--color-muted-foreground",
  ]) as string[]
  const shown = count === null || count === undefined ? "" : String(count)
  const capsule = shape === "capsule"
  const look = useBigRows() ? BIG_LOOK : LOOK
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
        style={{ minHeight: LINK_HEIGHT, paddingHorizontal: capsule ? 20 : 0 }}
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
            marginRight: capsule ? 12 : look.words - look.column,
          }}
        >
          <SFIcon {...symbol} size={look.symbol} color={accent} />
        </View>
        {/* Two lines fit into a capsule without making it higher than the one beside it. */}
        <Text
          variant="body"
          className={capsule ? "flex-1 py-1" : "flex-1 py-3"}
          numberOfLines={2}
        >
          {title}
        </Text>
        {shown ? (
          <Text
            variant="body"
            className="text-muted-foreground pl-3"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {shown}
          </Text>
        ) : null}
        <View className="pl-2.5">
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
