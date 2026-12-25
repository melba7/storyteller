// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useRef } from "react"
import { ScrollView, type ScrollViewInstance, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { ChapterRow } from "@/apple-look/player/ChapterRow"
import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { PlayingBars } from "@/apple-look/player/PlayingBars"
import { Text } from "@/components/ui/text"
import { SKIP_CHAPTER, chapterMenu } from "@/modules/podcasts/chapterMenu"
import {
  chaptersMadeByPhone,
  currentChapterIndex,
  MADE_CHAPTERS_NOTE,
} from "@/modules/podcasts/chapters"
import type { PodcastChapter } from "@/modules/podcasts/index"
import { HOLDS } from "@/modules/podcasts/ownSwipeView"
import { nativeIdFor } from "@/modules/podcasts/playback"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { Artwork } from "./Artwork"
import { EpisodeRowSwipe } from "./EpisodeRowSwipe"
import { PressableScale } from "./PressableScale"
import { openHeldMenu } from "./heldMenu"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"
import { chapterActions } from "./useChapters"
import { closeOpenRow } from "./useSwipeRow"

/**
 * The chapters of the episode. A tap plays from the start of a chapter. A swipe to the left or the
 * menu of a held row skips it: it is jumped over as ads are, but plays when tapped or sought into.
 */
export function ChapterList({
  episodeId,
  chapters,
}: {
  episodeId: string
  chapters: readonly PodcastChapter[]
}) {
  // Only the chapter playing is read, so the list draws again when it changes, not on every tick.
  const playing = usePlayerValue((v) =>
    currentChapterIndex(chapters, v.position),
  )
  const nativeId = usePlayerValue((v) => nativeIdFor(v, episodeId))
  const sheet = useSheet()
  // The chapter playing is in sight when the list opens: on a short sheet it was cut in half below.
  const list = useRef<ScrollViewInstance>(null)
  const placed = useRef(false)

  return (
    <View className="flex-1">
      {chaptersMadeByPhone(chapters) ? (
        <Text variant="caption" className="pb-1" style={{ color: sheet.muted }}>
          {MADE_CHAPTERS_NOTE}
        </Text>
      ) : null}
      <ScrollView
        ref={list}
        contentContainerStyle={{ paddingBottom: PANEL_FOOT }}
        showsVerticalScrollIndicator={false}
        onScrollBeginDrag={closeOpenRow}
      >
        {chapters.map((chapter, index) => (
          <View
            key={`${chapter.start}-${index}`}
            onLayout={
              index === playing
                ? (event) => {
                    if (placed.current) return
                    placed.current = true
                    const y = Math.max(0, event.nativeEvent.layout.y - 8)
                    if (y > 0) list.current?.scrollTo({ y, animated: false })
                  }
                : undefined
            }
          >
            <Chapter
              chapter={chapter}
              now={index === playing}
              onPlay={() => {
                void player.seekTo(chapter.start)
                void player.play()
              }}
              onSkip={() =>
                chapterActions.setSkipped(
                  nativeId,
                  chapter.start,
                  !chapter.skipped,
                )
              }
            />
          </View>
        ))}
      </ScrollView>
    </View>
  )
}

function Chapter({
  chapter: { title, start, imageUrl, skipped },
  now,
  onPlay,
  onSkip,
}: {
  chapter: PodcastChapter
  now: boolean
  onPlay: () => void
  /** Skips it from now on, or no longer. */
  onSkip: () => void
}) {
  const sheet = useSheet()
  const { layout, swipe } = chapterMenu(skipped)
  const time = formatTime(start)
  const choose = (id: string) => (id === SKIP_CHAPTER ? onSkip() : onPlay())
  return (
    <EpisodeRowSwipe
      actions={[swipe]}
      enabled
      onAction={onSkip}
      hold={{ entries: layoutEntries(layout), onSelect: choose }}
    >
      <PressableScale
        size="row"
        haptic="pick"
        className={rowPress(sheet.ink)}
        accessibilityRole="button"
        accessibilityLabel={`Play chapter ${title} from ${time}${skipped ? ", skipped" : ""}`}
        accessibilityState={{ selected: now }}
        accessibilityActions={[{ name: swipe.id, label: swipe.title }]}
        onAccessibilityAction={onSkip}
        onPress={onPlay}
        {...(HOLDS
          ? {}
          : { onLongPress: () => openHeldMenu(title, layout, choose) })}
      >
        <ChapterRow
          title={title}
          time={time}
          skipped={skipped}
          bars={now ? <Bars /> : null}
          picture={
            imageUrl ? (
              <Artwork
                uri={imageUrl}
                size={44}
                className="rounded-[5px] border-0"
              />
            ) : null
          }
        />
      </PressableScale>
    </EpisodeRowSwipe>
  )
}

function Bars() {
  return <PlayingBars moving={usePlayerValue((v) => v.isPlaying)} />
}

const TITLE_WIDTHS = ["58%", "72%", "46%", "64%", "52%"] as const

/** What stands there while the chapters are on their way: rows as high as theirs. */
export function ChapterShapes() {
  return (
    <SkeletonGroup className="flex-1">
      {TITLE_WIDTHS.map((title) => (
        <View
          key={title}
          className="h-[52px] flex-row items-center justify-between"
        >
          <Skeleton width={title} height={15} />
          <Skeleton width={44} height={10} />
        </View>
      ))}
    </SkeletonGroup>
  )
}
