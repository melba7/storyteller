// LOFI-FORK: the app's four buttons (see docs/POLISH-DESIGN.md, FORK.md).
//
// A page has one `MainPill`. What stands beside it is a `RoundButton`. Rows and cards have a
// `SmallPill`. All else is words in the accent (`WordButton`) or in a "…" menu. They dim while
// pressed and do not shrink, and they take their colours from what they stand on (apple-look/Tone).
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

import { useTone } from "./Tone"
import { BUTTON } from "./look"

export type Symbol = Pick<SFIconProps, "name" | "fallback" | "filled">

interface Common {
  onPress?: () => void
  /** What VoiceOver reads. */
  accessibilityLabel: string
  accessibilityHint?: string
  disabled?: boolean
  testID?: string
}

/**
 * The page's one main action, 48 high. On a page in a cover's colour it is white and its words have
 * the page's colour. Elsewhere it is filled purple with white words. `wide` fills its column.
 */
export function MainPill({
  label,
  symbol,
  wide = false,
  onPress,
  disabled = false,
  ...said
}: Common & { label: string; symbol?: Symbol; wide?: boolean }) {
  const tone = useTone()
  const [fill, words] = useCSSVariable([
    "--color-primary-fill",
    "--color-primary-fill-foreground",
  ]) as [string, string]
  const onCover = tone.kind === "cover"
  const ink = onCover ? tone.page : words
  return (
    <Pressable
      className={cn(
        "flex-row items-center justify-center gap-2 rounded-full px-5 active:opacity-60",
        wide && "w-full",
      )}
      style={{
        height: BUTTON.height,
        minWidth: BUTTON.pillWidth,
        backgroundColor: onCover ? "#ffffff" : fill,
      }}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      {...(onPress ? { onPress } : {})}
      {...said}
    >
      {symbol ? <SFIcon {...symbol} size={17} color={ink} /> : null}
      <Text
        variant="rowTitle"
        className="shrink"
        style={{ color: ink, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
        maxFontSizeMultiplier={1.4}
      >
        {label}
      </Text>
    </Pressable>
  )
}

/** A quiet action beside the main one: a circle of 48 with a symbol. `on` says that it is set. */
export function RoundButton({
  symbol,
  on = false,
  onPress,
  disabled = false,
  children,
  ...said
}: Common & { symbol?: Symbol; on?: boolean; children?: ReactNode }) {
  const tone = useTone()
  return (
    <Pressable
      className="items-center justify-center rounded-full active:opacity-60"
      style={{
        width: BUTTON.height,
        height: BUTTON.height,
        backgroundColor: tone.pill,
      }}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: on }}
      disabled={disabled}
      {...(onPress ? { onPress } : {})}
      {...said}
    >
      {children ??
        (symbol ? <SFIcon {...symbol} size={19} color={tone.accent} /> : null)}
    </Pressable>
  )
}

/**
 * The pill of a row or a card, 29 high with 44 to touch. `heard` (0 to 1) draws a short bar between
 * the symbol and the words, for something that was started.
 */
export function SmallPill({
  label,
  symbol,
  heard,
  onPress,
  disabled = false,
  ...said
}: Common & { label: string; symbol?: Symbol; heard?: number }) {
  const tone = useTone()
  return (
    <Pressable
      className="flex-row items-center gap-2 self-start rounded-full active:opacity-60"
      style={{
        minHeight: BUTTON.small,
        paddingLeft: 11,
        paddingRight: 12,
        backgroundColor: tone.pill,
      }}
      hitSlop={(BUTTON.touch - BUTTON.small) / 2}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      {...(onPress ? { onPress } : {})}
      {...said}
    >
      {symbol ? <SFIcon {...symbol} size={12} color={tone.pillInk} /> : null}
      {heard === undefined ? null : (
        <View
          className="h-[5px] w-6 overflow-hidden rounded-full"
          style={{ backgroundColor: tone.line }}
        >
          <View
            className="h-full rounded-full"
            style={{
              width: `${Math.round(Math.min(1, Math.max(0, heard)) * 100)}%`,
              backgroundColor: tone.pillInk,
            }}
          />
        </View>
      )}
      <Text
        variant="pill"
        style={{ color: tone.pillInk, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  )
}

/** Words that can be tapped, such as "Undo" in a note. Their area is 44 high. */
export function WordButton({
  label,
  onPress,
  disabled = false,
  ...said
}: Common & { label: string }) {
  const tone = useTone()
  return (
    <Pressable
      className="justify-center active:opacity-60"
      style={{ minHeight: BUTTON.touch }}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      {...(onPress ? { onPress } : {})}
      {...said}
    >
      <Text variant="body" style={{ color: tone.accent }}>
        {label}
      </Text>
    </Pressable>
  )
}
