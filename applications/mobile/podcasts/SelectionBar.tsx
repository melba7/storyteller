// LOFI-FORK: the podcasts section's screens (see FORK.md).
import {
  ArrowDownToLine,
  Bookmark,
  Ellipsis,
  ListStart,
  SquareCheck,
} from "lucide-react-native"
import { useMemo, useState } from "react"
import { Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { type SFSymbol } from "sf-symbols-typescript"

import { type Symbol } from "@/apple-look/Buttons"
import { useTone } from "@/apple-look/Tone"
import { BUTTON, RADIUS } from "@/apple-look/look"
import { Menu } from "@/components/ui/menu"
import { Text } from "@/components/ui/text"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import {
  type BulkAction,
  pickedEpisodes,
  selectionLabel,
} from "@/modules/podcasts/selection"

import { SFIcon } from "./SFIcon"
import { runBulk } from "./bulk"
import { useNotFailedIds } from "./useDownloads"
import { usePageFrame } from "./usePageFrame"
import { type Selection } from "./useSelection"

/** What one does most with several episodes, as buttons; the others are behind "More". */
const BUTTONS: { id: BulkAction; title: string; symbol: Symbol }[] = [
  {
    id: "played",
    title: "Played",
    symbol: { name: "rectangle.badge.checkmark", fallback: SquareCheck },
  },
  {
    id: "queueNext",
    title: "Play Next",
    symbol: {
      name: "text.line.first.and.arrowtriangle.forward",
      fallback: ListStart,
    },
  },
  {
    id: "download",
    title: "Download",
    symbol: { name: "arrow.down.circle", fallback: ArrowDownToLine },
  },
  {
    id: "star",
    title: "Save",
    symbol: { name: "bookmark", fallback: Bookmark },
  },
]
const MORE: { id: BulkAction; title: string; image: SFSymbol }[] = [
  {
    id: "queueLast",
    title: "Play Last",
    image: "text.line.last.and.arrowtriangle.forward",
  },
  { id: "unplayed", title: "Mark as Unplayed", image: "rectangle.badge.minus" },
  { id: "unstar", title: "Unsave", image: "bookmark.slash" },
  { id: "archive", title: "Archive", image: "archivebox" },
  { id: "unarchive", title: "Unarchive", image: "tray.and.arrow.up" },
]

/** How far the bar's words grow with the text size: beyond it they no longer fit beside others. */
const WORDS_MAX_SCALE = 1.3

const WORDS_ROW = 46
const BUTTONS_ROW = 58
/** Between the bar and what is under it. */
const GAP = 10

/** The room that a list keeps free at its end for the bar, so that its last row can be picked. */
export const SELECTION_ROOM = WORDS_ROW + BUTTONS_ROW + 2 * GAP

/** That room as a view, for the end of a list (`ListFooterComponent`) while `selection.on`. */
export function SelectionSpacer() {
  return <View style={{ height: SELECTION_ROOM }} />
}

/**
 * The bar at the bottom of a list while episodes are being picked: how many are picked, All and
 * Done, and under them what can be done with them. `episodes` is every episode in the list. It is
 * drawn after the list, over the tab bar and the mini player; the list leaves room for it at its
 * end with `SelectionSpacer`.
 *
 * On a closed iPhone Duo iOS takes a tap at the top of the page for "scroll to the top". So the
 * list sets `scrollsToTop={!selection.on}`.
 */
export function SelectionBar({
  selection,
  episodes,
  shows,
}: {
  selection: Selection
  episodes: readonly StoredEpisode[]
  shows: ReadonlyMap<string, Show>
}) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  const { bottom } = useSafeAreaInsets()
  const onPhone = useNotFailedIds()
  const picked = useMemo(
    () => pickedEpisodes(episodes, selection.selected),
    [episodes, selection.selected],
  )
  // While an action runs the buttons are off, so a second tap cannot start the same action again.
  const [busy, setBusy] = useState(false)
  const off = picked.length === 0 || busy

  async function run(action: BulkAction) {
    if (busy) return
    setBusy(true)
    try {
      await runBulk(action, picked, shows, onPhone)
      selection.done()
    } finally {
      setBusy(false)
    }
  }
  return (
    <View
      className="absolute"
      style={{
        left: left - GAP,
        right: right - GAP,
        bottom: bottom + GAP,
        borderRadius: RADIUS.group,
        backgroundColor: tone.card,
        boxShadow: "0px 4px 24px rgba(0, 0, 0, 0.3)",
      }}
    >
      <View
        className="flex-row items-center justify-between px-5"
        style={{ height: WORDS_ROW }}
      >
        <WordKey
          label="All"
          spoken="Select all episodes"
          onPress={() => selection.selectAll(episodes.map((e) => e.id))}
        />
        <Text
          variant="cardTitle"
          className="shrink"
          style={{ color: tone.ink }}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
          numberOfLines={1}
        >
          {/* Only the rows still shown count: a filter or Clear can hide picked ones. */}
          {selectionLabel(picked.length)}
        </Text>
        <WordKey
          label="Done"
          spoken="Finish selecting"
          strong
          onPress={selection.done}
        />
      </View>
      <View className="flex-row px-2" style={{ height: BUTTONS_ROW }}>
        {BUTTONS.map(({ id, title, symbol }) => (
          <Pressable
            key={id}
            className="flex-1 active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${selectionLabel(picked.length)}`}
            accessibilityState={{ disabled: off }}
            disabled={off}
            onPress={() => void run(id)}
          >
            <Key title={title} symbol={symbol} off={off} />
          </Pressable>
        ))}
        <View className="flex-1">
          <Menu
            actions={MORE.map(({ id, title, image }) => ({
              id,
              title,
              image,
              onPress: () => void run(id),
            }))}
          >
            <Key
              title="More"
              symbol={{ name: "ellipsis", fallback: Ellipsis }}
              off={off}
              disabled={off}
              accessibilityLabel="More for the selected episodes"
            />
          </Menu>
        </View>
      </View>
    </View>
  )
}

function WordKey({
  label,
  spoken,
  strong = false,
  onPress,
}: {
  label: string
  spoken: string
  strong?: boolean
  onPress: () => void
}) {
  const { accent } = useTone()
  return (
    <Pressable
      className="justify-center active:opacity-60"
      style={{ minHeight: BUTTON.touch, minWidth: BUTTON.touch }}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
    >
      <Text
        variant={strong ? "cardTitle" : "second"}
        className={strong ? "text-right" : ""}
        style={{ color: accent }}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        {label}
      </Text>
    </Pressable>
  )
}

/** A symbol over its word. */
function Key({
  title,
  symbol,
  off,
}: {
  title: string
  symbol: Symbol
  off: boolean
  /** Both are read by the menu around it. */
  disabled?: boolean
  accessibilityLabel?: string
}) {
  const tone = useTone()
  const color = off ? tone.quiet : tone.accent
  return (
    <View
      className="items-center justify-center gap-1"
      style={{ height: BUTTONS_ROW - 8, opacity: off ? 0.6 : 1 }}
    >
      <SFIcon {...symbol} size={20} color={color} />
      <Text
        variant="date"
        style={{ color }}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
        numberOfLines={1}
      >
        {title}
      </Text>
    </View>
  )
}
