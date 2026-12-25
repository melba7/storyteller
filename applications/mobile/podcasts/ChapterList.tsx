// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useRef } from "react"
import { ScrollView, type ScrollViewInstance, Switch, View } from "react-native"
import { useUniwind } from "uniwind"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { Text } from "@/components/ui/text"
import {
  chaptersMadeByPhone,
  currentChapterIndex,
  MADE_CHAPTERS_NOTE,
} from "@/modules/podcasts/chapters"
import type { PodcastChapter } from "@/modules/podcasts/index"
import { nativeIdFor } from "@/modules/podcasts/playback"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { switchRest } from "@/modules/podcasts/playerLook"
import { isDarkTheme } from "@/modules/podcasts/theme"

import { Artwork } from "./Artwork"
import { PressableScale } from "./PressableScale"
import { pick } from "./haptics"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"
import { chapterActions } from "./useChapters"

/**
 * The chapters of the episode: the one playing says so, a tap plays from the start of a chapter,
 * and each has a switch, under "Skip", to skip it. A skipped chapter is jumped over as ads are, but
 * one you tap or seek into plays.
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
  const switchOff = switchRest(sheet.ink, !isDarkTheme(useUniwind().theme))
  // The chapter playing is in sight when the list opens: on a short sheet it was cut in half below.
  const list = useRef<ScrollViewInstance>(null)
  const placed = useRef(false)

  function play(chapter: PodcastChapter) {
    pick()
    void player.seekTo(chapter.start)
    void player.play()
  }

  return (
    <View className="flex-1">
      {/* Above the list, so the switches keep their word while the chapters scroll. */}
      <View className="flex-row items-end gap-3 pb-1">
        <Text
          variant="caption"
          className="flex-1"
          style={{ color: sheet.muted }}
        >
          {chaptersMadeByPhone(chapters) ? MADE_CHAPTERS_NOTE : ""}
        </Text>
        {/* What the switches under it do. Each says it to VoiceOver itself. */}
        <Text
          variant="caption"
          className="text-center"
          style={{ color: sheet.muted, width: SWITCH_ROOM }}
          maxFontSizeMultiplier={1.3}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          Skip
        </Text>
      </View>
      <ScrollView
        ref={list}
        contentContainerStyle={{ paddingBottom: PANEL_FOOT }}
        showsVerticalScrollIndicator={false}
      >
        {chapters.map((chapter, index) => (
          <View
            key={`${chapter.start}-${index}`}
            className="flex-row items-center gap-3"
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
            <PressableScale
              size="row"
              // `play` ticks itself.
              haptic={false}
              className={`flex-1 ${rowPress(sheet.ink)}`}
              accessibilityRole="button"
              accessibilityLabel={`Play chapter ${chapter.title} from ${formatTime(chapter.start)}`}
              accessibilityState={{ selected: index === playing }}
              onPress={() => play(chapter)}
            >
              <View className="min-h-14 flex-row items-center gap-3 py-1.5">
                {chapter.imageUrl ? (
                  <Artwork
                    uri={chapter.imageUrl}
                    size={44}
                    className="rounded-[5px] border-0"
                  />
                ) : null}
                <View
                  className={chapter.skipped ? "flex-1 opacity-50" : "flex-1"}
                >
                  <Text
                    variant="queueTitle"
                    className={index === playing ? "font-semibold" : ""}
                    style={{ color: sheet.ink }}
                    numberOfLines={3}
                  >
                    {chapter.title}
                  </Text>
                  <Text
                    variant="caption"
                    style={{
                      color: index === playing ? sheet.quiet : sheet.muted,
                    }}
                  >
                    {index === playing
                      ? `${formatTime(chapter.start)} · Playing`
                      : formatTime(chapter.start)}
                  </Text>
                </View>
              </View>
            </PressableScale>
            <View className="items-center" style={{ width: SWITCH_ROOM }}>
              <Switch
                style={{ transform: [{ scale: 0.8 }] }}
                // iOS draws its bar for a light page, which this one is not.
                ios_backgroundColor={switchOff}
                trackColor={{ false: switchOff }}
                value={chapter.skipped}
                accessibilityLabel={`Skip the chapter ${chapter.title}`}
                onValueChange={(skipped) =>
                  chapterActions.setSkipped(nativeId, chapter.start, skipped)
                }
              />
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  )
}

/** The room of a switch, which its word stands over. */
const SWITCH_ROOM = 56

const TITLE_WIDTHS = ["58%", "72%", "46%", "64%", "52%"] as const

/** What stands there while the chapters are on their way: rows as high as theirs. */
export function ChapterShapes() {
  return (
    <SkeletonGroup className="flex-1 pt-7">
      {TITLE_WIDTHS.map((title) => (
        <View key={title} className="h-14 justify-center gap-2">
          <Skeleton width={title} height={15} />
          <Skeleton width={44} height={10} />
        </View>
      ))}
    </SkeletonGroup>
  )
}
