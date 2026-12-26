// LOFI-FORK: the app's four buttons (see docs/POLISH-DESIGN.md, FORK.md).
//
// A page has one `MainPill`. What stands beside it is a `RoundButton`. Rows and cards have a
// `SmallPill`. All else is words in the accent (`WordButton`) or in a "…" menu. They dim while
// pressed and do not shrink, and they take their colours from what they stand on (apple-look/Tone).
import { type ReactNode } from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

import { Ring, Wheel } from "./Ring"
import { useTone } from "./Tone"
import { BUTTON } from "./look"
import { besideWords } from "./textScale"

export type Symbol = Pick<SFIconProps, "name" | "fallback" | "filled">

interface Common {
  onPress?: () => void
  /** What VoiceOver reads. */
  accessibilityLabel: string
  accessibilityHint?: string
  disabled?: boolean
  testID?: string
  /** What is felt with a press, as in PressableScale. `false` when `onPress` makes its own. */
  haptic?: "tap" | "pick" | false
}

interface Busy {
  /** Something is loading: a small wheel turns in the symbol's place. It can still be pressed. */
  busy?: boolean
  /** Something is on its way, 0 to 1: a ring shows how far it is. */
  progress?: number | null
}

/** What PressableScale needs of a button. */
function pressed({
  disabled = false,
  busy = false,
  on,
  ...said
}: Common & { busy?: boolean; on?: boolean }) {
  return {
    size: "button" as const,
    accessibilityRole: "button" as const,
    accessibilityState: {
      disabled,
      busy,
      ...(on === undefined ? {} : { selected: on }),
    },
    disabled,
    ...said,
  }
}

/** A button that can't be used now. */
const FADED = "opacity-40"

const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
} as const

/** The words of a pill grow with iOS's text size up to here, and then get smaller to fit. */
const PILL_MOST = 1.4

/**
 * The page's one main action, 48 high. On a page in a cover's colour it is white and its words have
 * the page's colour. Elsewhere it is filled purple with white words. It is at least 204 wide, as a
 * show's and a book's; `snug` makes it as wide as its words, and `wide` as wide as its column (in a
 * row, as wide as the others leave room). `colors` are its own, for a page that has nothing
 * (podcasts/EmptyState.tsx).
 */
export function MainPill({
  label,
  symbol,
  wide = false,
  snug = false,
  busy = false,
  progress = null,
  colors,
  ...common
}: Common &
  Busy & {
    label: string
    symbol?: Symbol
    wide?: boolean
    snug?: boolean
    colors?: { fill: string; ink: string }
  }) {
  const tone = useTone()
  const [fill, words] = useCSSVariable([
    "--color-primary-fill",
    "--color-primary-fill-foreground",
  ]) as [string, string]
  const onCover = tone.kind === "cover"
  const ink = colors?.ink ?? (onCover ? tone.page : words)
  const points = besideWords(18, PILL_MOST)
  return (
    <PressableScale
      className={cn(
        wide ? "w-full shrink" : "max-w-full",
        common.disabled && FADED,
      )}
      style={{
        ...row,
        // A symbol and a letter both have a little air around them: this comes to 8.5
        gap: 7,
        minHeight: BUTTON.height,
        minWidth: wide || snug ? 0 : BUTTON.pillWidth,
        // Words in the middle of a column need less at their sides: "Resume" under a small cover
        paddingHorizontal: wide ? 14 : 20,
        borderRadius: BUTTON.height / 2,
        backgroundColor: colors?.fill ?? (onCover ? "#ffffff" : fill),
      }}
      {...pressed({ ...common, busy })}
    >
      {busy ? (
        <Wheel size={points} color={ink} />
      ) : progress !== null ? (
        <Ring
          fraction={progress}
          size={points + 3}
          color={ink}
          track={`${onCover ? "#000000" : "#ffffff"}33`}
        />
      ) : symbol ? (
        <SFIcon {...symbol} size={points} weight="semibold" color={ink} />
      ) : null}
      <Text
        variant="rowTitle"
        className="shrink"
        // "Downloading 45%" counts up: its digits keep one width, so the words stay put
        style={{ color: ink, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
        maxFontSizeMultiplier={PILL_MOST}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {label}
      </Text>
    </PressableScale>
  )
}

/**
 * A quiet action beside the main one: a circle of 48 with a symbol. `on` says that it is set. With
 * `progress` a ring runs around its edge.
 */
export function RoundButton({
  symbol,
  children,
  busy = false,
  progress = null,
  on = false,
  ...common
}: Common & Busy & { symbol?: Symbol; on?: boolean; children?: ReactNode }) {
  const tone = useTone()
  const face = busy ? (
    <Wheel size={20} color={tone.accent} />
  ) : (
    (children ??
    (symbol ? (
      <SFIcon
        {...symbol}
        size={besideWords(progress === null ? 17 : 13, PILL_MOST)}
        weight="semibold"
        color={tone.accent}
      />
    ) : null))
  )
  return (
    <PressableScale
      className={cn(common.disabled && FADED)}
      style={{
        ...row,
        width: BUTTON.height,
        height: BUTTON.height,
        borderRadius: BUTTON.height / 2,
        // On a cover's colour it is a hair lighter than the page, so the white pill stays the main one
        backgroundColor:
          tone.kind === "cover" ? "rgba(255, 255, 255, 0.09)" : tone.pill,
      }}
      {...pressed({ ...common, busy, on })}
    >
      {progress === null ? (
        face
      ) : (
        <Ring
          fraction={progress}
          size={BUTTON.height}
          color={tone.accent}
          track="transparent"
        >
          {face}
        </Ring>
      )}
    </PressableScale>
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
  busy = false,
  ...common
}: Common & {
  label: string
  symbol?: Symbol
  heard?: number
  busy?: boolean
}) {
  const tone = useTone()
  const points = besideWords(12.9)
  return (
    <PressableScale
      className={cn("self-start", common.disabled && FADED)}
      style={{
        ...row,
        // With the air around the symbol this comes to 11, 8 and 12
        gap: 6.5,
        minHeight: BUTTON.small,
        paddingLeft: 9.5,
        paddingRight: 12,
        borderRadius: BUTTON.height / 2,
        backgroundColor: tone.pill,
      }}
      hitSlop={(BUTTON.touch - BUTTON.small) / 2}
      {...pressed({ ...common, busy })}
    >
      {busy ? (
        <Wheel size={points} color={tone.pillInk} />
      ) : symbol ? (
        <SFIcon
          {...symbol}
          size={points}
          weight="semibold"
          color={tone.pillInk}
        />
      ) : null}
      {heard === undefined ? null : (
        <View className="h-[5px] w-6 overflow-hidden rounded-full">
          <View
            className="absolute inset-0 opacity-30"
            style={{ backgroundColor: tone.pillInk }}
          />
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
    </PressableScale>
  )
}

/** Words that can be tapped, such as "Undo" in a note. Their area is 44 high. */
export function WordButton({ label, ...common }: Common & { label: string }) {
  const tone = useTone()
  return (
    <PressableScale
      className={cn(common.disabled && FADED)}
      style={{ justifyContent: "center", minHeight: BUTTON.touch }}
      {...pressed(common)}
    >
      <Text variant="body" style={{ color: tone.accent }}>
        {label}
      </Text>
    </PressableScale>
  )
}
