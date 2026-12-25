// LOFI-FORK: the chapters of a book in the picture's place (see FORK.md).
import { ScrollView } from "react-native"

import { ChapterRow } from "@/apple-look/player/ChapterRow"
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { PlayingBars } from "@/apple-look/player/PlayingBars"
import { usePlayingInSight } from "@/apple-look/player/usePlayingInSight"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { PressableScale } from "@/podcasts/PressableScale"
import { rowPress } from "@/podcasts/rowPress"
import { useAppSelector } from "@/store/appState"
import { getIsPlaying } from "@/store/selectors/bookshelfSelectors"

import { useChapterMoves, usePlayingChapter } from "./useChapterMoves"

/** A tap plays from the start of a chapter. The one that plays is in sight when the list opens. */
export function BookChapterList({ ready }: { ready: boolean }) {
  const { chapters, index: playing } = usePlayingChapter()
  const { play } = useChapterMoves()
  const colors = usePlayerColors()
  const { list, onList, onRow } = usePlayingInSight(playing, PANEL_FOOT)
  if (!ready) return null
  return (
    <ScrollView
      ref={list}
      onLayout={onList}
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
            onLayout={onRow(index)}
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
