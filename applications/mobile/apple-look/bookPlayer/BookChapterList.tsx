// LOFI-FORK: the chapters of a book in the picture's place (see FORK.md).
import { useRef } from "react"
import { ScrollView, type ScrollViewInstance, View } from "react-native"

import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { PressableScale } from "@/podcasts/PressableScale"
import { rowPress } from "@/podcasts/rowPress"

import { useChapterMoves, usePlayingChapter } from "./useChapterMoves"

/** What stays free above the chapter that plays, so that the one before it is seen as well. */
const ABOVE = 56

/** A tap plays from the start of a chapter. The one that plays is in sight when the list opens. */
export function BookChapterList({ ready }: { ready: boolean }) {
  const { chapters, index: playing } = usePlayingChapter()
  const { goTo } = useChapterMoves()
  const colors = usePlayerColors()
  const list = useRef<ScrollViewInstance>(null)
  const placed = useRef(false)
  if (!ready) return null
  return (
    <ScrollView
      ref={list}
      contentContainerStyle={{ paddingBottom: PANEL_FOOT }}
      showsVerticalScrollIndicator={false}
    >
      {chapters.map((chapter, index) => {
        const now = index === playing
        const words = [
          chapter.title,
          chapter.length === null ? null : formatTime(chapter.length),
          now ? "playing" : null,
        ].filter(Boolean)
        return (
          <PressableScale
            key={`${chapter.file}-${chapter.start}-${index}`}
            size="row"
            haptic="pick"
            className={rowPress(colors.ink)}
            accessibilityRole="button"
            accessibilityLabel={words.join(", ")}
            accessibilityState={{ selected: now }}
            onLayout={
              now
                ? ({ nativeEvent: { layout } }) => {
                    if (placed.current) return
                    placed.current = true
                    const y = Math.max(0, layout.y - ABOVE)
                    if (y > 0) list.current?.scrollTo({ y, animated: false })
                  }
                : undefined
            }
            onPress={() => {
              if (!now) goTo(chapter)
            }}
          >
            <View className="min-h-[52px] flex-row items-center gap-3 py-2">
              <Text
                variant="queueTitle"
                className={now ? "flex-1 font-semibold" : "flex-1"}
                style={{ color: colors.ink }}
                numberOfLines={3}
                maxFontSizeMultiplier={WORDS_MAX_SCALE}
              >
                {chapter.title}
              </Text>
              <Text
                variant="caption"
                style={{
                  color: now ? colors.ink : colors.tint,
                  fontVariant: ["tabular-nums"],
                }}
                maxFontSizeMultiplier={WORDS_MAX_SCALE}
              >
                {now
                  ? "Playing"
                  : chapter.length === null
                    ? ""
                    : formatTime(chapter.length)}
              </Text>
            </View>
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}
