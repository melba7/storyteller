// LOFI-FORK: the pill with the chapter that plays, and a chapter back and on at its ends (see
// FORK.md).
import {
  ChevronDown,
  ChevronUp,
  type LucideIcon,
  SkipBack,
  SkipForward,
} from "lucide-react-native"
import { Pressable, View } from "react-native"

import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { pillColor } from "@/apple-look/player/playerColors"
import { WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { pick, tap } from "@/podcasts/haptics"

export const CHAPTER_BAR_HEIGHT = 48

/** It stands where the podcast player has the volume. A tap on the name opens the chapters. */
export function ChapterBar({
  title,
  open,
  onChapters,
  onBack,
  onOn,
}: {
  /** Undefined until the book is there. */
  title: string | undefined
  /** The chapters are shown. */
  open: boolean
  onChapters: () => void
  onBack: () => void
  /** Null in the last chapter. */
  onOn: (() => void) | null
}) {
  const colors = usePlayerColors()
  const chevron = open
    ? ({ name: "chevron.down", fallback: ChevronDown } as const)
    : ({ name: "chevron.up", fallback: ChevronUp } as const)
  return (
    <View
      className="flex-1 flex-row items-center rounded-full"
      style={{ backgroundColor: pillColor(colors) }}
    >
      <End
        symbol="backward.end.fill"
        fallback={SkipBack}
        label="Previous chapter"
        color={colors.ink}
        onPress={onBack}
      />
      <Pressable
        className="h-full flex-1 flex-row items-center justify-center gap-2 active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel={
          title
            ? `Chapter: ${title}. ${open ? "Hide" : "Show"} the chapters`
            : "Chapters"
        }
        onPress={() => {
          pick()
          onChapters()
        }}
      >
        <Text
          variant="rowTitle"
          className="shrink"
          style={{ color: colors.ink }}
          numberOfLines={1}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
        >
          {title ?? "Chapters"}
        </Text>
        <SFIcon {...chevron} size={12} color={colors.tint} />
      </Pressable>
      <End
        symbol="forward.end.fill"
        fallback={SkipForward}
        label="Next chapter"
        color={onOn ? colors.ink : colors.rest}
        onPress={onOn}
      />
    </View>
  )
}

function End({
  symbol,
  fallback,
  label,
  color,
  onPress,
}: {
  symbol: "backward.end.fill" | "forward.end.fill"
  fallback: LucideIcon
  label: string
  color: string
  onPress: (() => void) | null
}) {
  return (
    <Pressable
      className="h-full w-[52px] items-center justify-center active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: onPress === null }}
      disabled={onPress === null}
      onPress={() => {
        tap()
        onPress?.()
      }}
    >
      <SFIcon
        name={symbol}
        size={17}
        color={color}
        fallback={fallback}
        filled
      />
    </Pressable>
  )
}
