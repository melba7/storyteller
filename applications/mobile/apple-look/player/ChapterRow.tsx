// LOFI-FORK: one chapter in the list of both players (see docs/POLISH-DESIGN.md, FORK.md).
import { SkipForward } from "lucide-react-native"
import { type ReactNode } from "react"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"

import { usePlayerColors } from "./PlayerGround"
import { WORDS_MAX_SCALE } from "./playerPlan"

/**
 * The chapter's name and its time, with the moving bars before the time of the one that plays. One
 * that is skipped is half as strong and has a small sign after its time. What a touch does and what
 * VoiceOver says is up to the caller.
 */
export function ChapterRow({
  title,
  time,
  bars,
  skipped = false,
  picture,
}: {
  title: string | undefined
  time: string
  /** The moving bars, only for the one that plays. */
  bars?: ReactNode
  skipped?: boolean
  picture?: ReactNode
}) {
  const colors = usePlayerColors()
  const now = Boolean(bars)
  return (
    <View
      className="min-h-[52px] flex-row items-center gap-3 py-2"
      style={skipped ? { opacity: 0.5 } : null}
    >
      {picture}
      <Text
        variant="queueTitle"
        className={now ? "flex-1 font-semibold" : "flex-1"}
        style={{ color: colors.ink }}
        numberOfLines={3}
      >
        {title}
      </Text>
      {bars}
      <Text
        variant="caption"
        style={{
          color: now ? colors.ink : colors.tint,
          fontVariant: ["tabular-nums"],
        }}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        {time}
      </Text>
      {skipped ? (
        <SFIcon
          name="forward.end.fill"
          size={11}
          color={colors.tint}
          fallback={SkipForward}
        />
      ) : null}
    </View>
  )
}
