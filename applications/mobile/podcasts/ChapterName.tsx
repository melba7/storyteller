// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { Pressable } from "react-native"

import {
  usePlayerColors,
  usePlayerSpot,
} from "@/apple-look/player/PlayerGround"
import { ROW, WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"
import { CHAPTER_NAME_MENU } from "@/modules/podcasts/chapterMenu"
import { HOLDS, OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { openHeldMenu } from "./heldMenu"
import { chapterActions } from "./useChapters"

/** As high as a finger needs. Under the row of the times nothing begins for a point more. */
const TOUCH = 44
/** The words are about so high. */
const WORDS = 17

/**
 * The chapter that plays, between the two times: the way to all of them. Holding it goes a chapter
 * back or on.
 */
export function ChapterName({
  name,
  onChapters,
}: {
  name: string
  onChapters: () => void
}) {
  const { ground } = usePlayerSpot()
  const choose = (id: string) => {
    if (id === "previous") chapterActions.previous()
    else if (id === "next") chapterActions.next()
    // "All Chapters", or a tap on the name while it is lifted.
    else onChapters()
  }
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Chapter: ${name}`}
      accessibilityHint="Shows the chapters"
      accessibilityActions={VOICE_OVER}
      onAccessibilityAction={(event) => choose(event.nativeEvent.actionName)}
      onPress={onChapters}
      hitSlop={{ bottom: TOUCH - ROW.times, left: 8, right: 8 }}
      style={{ height: ROW.times }}
      {...(HOLDS
        ? {}
        : { onLongPress: () => openHeldMenu(name, CHAPTER_NAME_MENU, choose) })}
    >
      <OwnSwipeView
        swipes={false}
        // Held where it can be tapped, but only the words are lifted.
        hitSlop={{ bottom: ROW.times - WORDS, left: 8, right: 8 }}
        hold={layoutEntries(CHAPTER_NAME_MENU)}
        holdGround={ground}
        holdMargin={14}
        holdOver={8}
        holdCorner={17}
        onHold={(event) => choose(event.nativeEvent.id)}
      >
        <QuietWords>{name}</QuietWords>
      </OwnSwipeView>
    </Pressable>
  )
}

const VOICE_OVER = CHAPTER_NAME_MENU.groups.flat().map(({ id, title }) => ({
  name: id,
  label: title,
}))

/** Plain words in line with the times. */
export function QuietWords({ children }: { children: string }) {
  const colors = usePlayerColors()
  return (
    <Text
      variant="time"
      className="text-center"
      style={{ color: colors.tint, fontVariant: ["tabular-nums"] }}
      numberOfLines={1}
      maxFontSizeMultiplier={WORDS_MAX_SCALE}
    >
      {children}
    </Text>
  )
}
