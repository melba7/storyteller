// LOFI-FORK: the Books player's words under the cover, and its scrubber (see FORK.md).
import { View } from "react-native"

import { ProgressBar } from "@/components/ProgressBar"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"

/** Times that tick must not move what is beside them. */
const tabular = { fontVariant: ["tabular-nums" as const] }

const mutedTone = (washed: boolean) =>
  washed ? "text-white/75" : "text-muted-foreground"

/** The title, who wrote and reads it, and the chapter that plays. */
export function BookPlayerTitle({
  title,
  byline,
  chapter,
  washed,
  compact = false,
}: {
  title: string
  byline: string
  chapter: string | undefined
  washed: boolean
  /** Beside the cover, where the height is short. */
  compact?: boolean
}) {
  return (
    <View className={cn("w-full px-6", !compact && "pt-4")}>
      <Text
        numberOfLines={2}
        maxFontSizeMultiplier={1.4}
        className={cn("text-[22px] font-bold", washed && "text-white")}
      >
        {title}
      </Text>
      {byline ? (
        <Text
          numberOfLines={compact ? 1 : 2}
          maxFontSizeMultiplier={1.4}
          className={cn("text-[15px]", mutedTone(washed))}
        >
          {byline}
        </Text>
      ) : null}
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.4}
        className={cn("mb-2 text-[15px]", mutedTone(washed))}
      >
        {chapter}
      </Text>
    </View>
  )
}

/** The bar that can be dragged, over the time gone, the time left and the file's rest. */
export function BookPlayerScrubber({
  washed,
  ready,
  duration,
  progress,
  gone,
  left,
  rest,
  onSeek,
  onPanStart,
  onPanStop,
}: {
  washed: boolean
  /** Without it the times stay empty: they would be those of the book before. */
  ready: boolean
  duration: number
  progress: number
  /** The time gone in this file, such as "1:42:10". */
  gone: string
  /** The time left, in words. */
  left: string
  /** The rest of this file, such as "-3:20:05". */
  rest: string
  onSeek: (progress: number) => void
  onPanStart: () => void
  onPanStop: () => void
}) {
  const side = cn("w-[72px] text-[13px] font-semibold", mutedTone(washed))
  return (
    <>
      <View className="w-full px-6">
        <ProgressBar
          slim
          className="h-11"
          trackClassName={washed ? "bg-white/30" : undefined}
          fillClassName={washed ? "bg-white" : undefined}
          accessibilityLabel="Playback position"
          start={0}
          stop={ready ? duration : 0}
          progress={ready ? progress : 0}
          onProgressChange={onSeek}
          onPanStart={onPanStart}
          onPanStop={onPanStop}
        />
      </View>
      <View className="w-full flex-row items-center justify-between gap-2 px-6">
        <Text
          className={side}
          style={tabular}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          adjustsFontSizeToFit
        >
          {ready && gone}
        </Text>
        {/* Words, so its digits are not all as wide as each other: "under  1 min" had a gap. */}
        <Text
          className={cn("flex-1 text-center text-[13px]", mutedTone(washed))}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {ready && `${left} left`}
        </Text>
        <Text
          className={cn(side, "text-right")}
          style={tabular}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          adjustsFontSizeToFit
        >
          {ready && rest}
        </Text>
      </View>
    </>
  )
}
