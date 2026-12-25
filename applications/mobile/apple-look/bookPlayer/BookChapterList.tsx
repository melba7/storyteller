// LOFI-FORK: the chapters of a book in the picture's place (see FORK.md).
import { useRef } from "react"
import { ScrollView, type ScrollViewInstance } from "react-native"

import { ChapterRow } from "@/apple-look/player/ChapterRow"
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { PlayingBars } from "@/apple-look/player/PlayingBars"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { PressableScale } from "@/podcasts/PressableScale"
import { rowPress } from "@/podcasts/rowPress"
import { useAppSelector } from "@/store/appState"
import { getIsPlaying } from "@/store/selectors/bookshelfSelectors"

import { useChapterMoves, usePlayingChapter } from "./useChapterMoves"

/** What stays free above the chapter that plays, so that the one before it is seen as well. */
const ABOVE = 56

/** A tap plays from the start of a chapter. The one that plays is in sight when the list opens. */
export function BookChapterList({ ready }: { ready: boolean }) {
  const { chapters, index: playing } = usePlayingChapter()
  const { play } = useChapterMoves()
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
        const length = chapter.length === null ? "" : formatTime(chapter.length)
        const words = [chapter.title, length, now ? "playing" : ""]
        return (
          <PressableScale
            key={`${chapter.file}-${chapter.start}-${index}`}
            size="row"
            haptic="pick"
            className={rowPress(colors.ink)}
            accessibilityRole="button"
            accessibilityLabel={words.filter(Boolean).join(", ")}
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
            onPress={() => void play(chapter)}
          >
            <ChapterRow
              title={chapter.title}
              time={length}
              bars={now ? <Bars /> : null}
            />
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}

function Bars() {
  return <PlayingBars moving={useAppSelector(getIsPlaying)} />
}
