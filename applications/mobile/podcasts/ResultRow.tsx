// LOFI-FORK: the podcasts section's screens (see FORK.md).
//
// What one finds: the shows and episodes of Search, of the charts and of "Trending Episodes". They
// are one family with the rows of an order (RowLook.tsx): the same words, the same gap to the cover
// and the line under the words, with a larger cover, because a cover is what one knows a show by.
import { type ReactNode } from "react"
import { ActivityIndicator, StyleSheet, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useTone } from "@/apple-look/Tone"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"

import { Artwork } from "./Artwork"
import { usePageFrame } from "./usePageFrame"
import { TILE_MAX_SCALE, useTileScale } from "./useTileScale"

/** The side of a result's cover, and how far its words stand from it. */
const COVER = 68
const GAP = SPACE.besidePicture
/** What a row keeps free over and under itself. */
const AROUND = 11
/** A name of two lines and the quiet line, as high as their text styles are. */
const WORDS = 2 * 20.57 + 17.88
/** The disc of the round button at a row's end. */
export const RESULT_DISC = 30
/** The room of a number before the cover, in a chart. */
export const RESULT_RANK = 26

/** How high a result is: all of them the same, so that a list of them never moves. */
export function useResultHeight(): number {
  return Math.ceil(Math.max(COVER, WORDS * useTileScale())) + 2 * AROUND
}

/** How wide a result's cover and words are beside the round button at its end. */
export const resultWords = (width: number) =>
  width - (BUTTON.touch + RESULT_DISC) / 2

/** A result's cover and words: the name on up to two lines and a quiet line, which can end in a mark. */
export function ResultWords({
  imageUrl,
  title,
  line,
  mark,
}: {
  imageUrl: string | null
  title: string
  line: string
  mark?: ReactNode
}) {
  return (
    <>
      <Artwork uri={imageUrl} size={COVER} />
      <View className="flex-1">
        <Text
          variant="queueTitle"
          numberOfLines={2}
          maxFontSizeMultiplier={TILE_MAX_SCALE}
        >
          {title}
        </Text>
        {line || mark ? (
          <View className="flex-row items-center gap-1.5">
            <Text
              variant="caption"
              className="text-muted-foreground shrink"
              numberOfLines={1}
              maxFontSizeMultiplier={TILE_MAX_SCALE}
            >
              {line}
            </Text>
            {mark}
          </View>
        ) : null}
      </View>
    </>
  )
}

/** The style of the view that `ResultWords` stand in. */
export const RESULT_WORDS = {
  flexDirection: "row",
  alignItems: "center",
  gap: GAP,
} as const

/** Where a result's words start, without and with a chart's number before the cover. */
const WORDS_AT = COVER + GAP
export const RANKED_WORDS_AT = RESULT_RANK + GAP + WORDS_AT

/** The faint line under a result. It starts where the words do. */
export function ResultLine({ from = WORDS_AT }: { from?: number }) {
  return (
    <View
      pointerEvents="none"
      className="bg-border absolute right-0 bottom-0"
      style={{
        left: from,
        height: StyleSheet.hairlineWidth,
      }}
    />
  )
}

/** What the results under it are, in quiet words. `busy` turns a small wheel at its end. */
export function ResultHeading({
  title,
  first = false,
  busy = false,
}: {
  title: string
  first?: boolean
  busy?: boolean
}) {
  const { quiet } = useTone()
  return (
    <View
      className="flex-row items-center justify-between"
      style={{ paddingTop: first ? 14 : 24, paddingBottom: 2 }}
    >
      <Text
        variant="pill"
        className="text-muted-foreground shrink"
        accessibilityRole="header"
      >
        {title}
      </Text>
      {/* It takes no height of its own, so nothing moves when it goes. */}
      <View style={{ height: 0, justifyContent: "center" }}>
        {busy ? (
          <ActivityIndicator color={quiet} accessibilityLabel="Searching" />
        ) : null}
      </View>
    </View>
  )
}

/** Results while they are looked for: rows of the real ones' size under their heading. */
export function ResultsSkeleton({
  rows,
  first = false,
}: {
  rows: number
  first?: boolean
}) {
  return (
    <SkeletonGroup>
      <View style={{ paddingTop: first ? 14 : 24, paddingBottom: 2 }}>
        <View className="justify-center" style={{ height: 17.88 }}>
          <Skeleton width={110} height={12} radius={6} />
        </View>
      </View>
      {Array.from({ length: rows }, (_, row) => (
        <ResultShape key={row} />
      ))}
    </SkeletonGroup>
  )
}

/** The shape of one result, for a `SkeletonGroup`. `end` is the round button at its end. */
export function ResultShape({
  ranked = false,
  end = true,
}: {
  ranked?: boolean
  end?: boolean
}) {
  const height = useResultHeight()
  return (
    <View className="flex-row items-center" style={{ height, gap: GAP }}>
      {ranked ? (
        <View style={{ width: RESULT_RANK }}>
          <Skeleton width={16} height={14} radius={5} />
        </View>
      ) : null}
      <Skeleton width={COVER} height={COVER} radius={RADIUS.smallCover} />
      <View className="flex-1 gap-2.5">
        <Skeleton width="75%" height={12} radius={6} />
        <Skeleton width="45%" height={12} radius={6} />
      </View>
      {end ? (
        <Skeleton
          width={RESULT_DISC}
          height={RESULT_DISC}
          radius={RESULT_DISC / 2}
        />
      ) : null}
    </View>
  )
}

/** Keeps its page's or its half's sides free. */
export function Sides({ children }: { children: ReactNode }) {
  const { left, right } = usePageFrame()
  return (
    <View style={{ paddingLeft: left, paddingRight: right }}>{children}</View>
  )
}

/** The middle of a result's round button on the row's right end, 44 to touch. */
export function ResultEnd({ children }: { children: ReactNode }) {
  return (
    <View
      className="absolute top-0 bottom-0 items-center justify-center"
      style={{ right: (RESULT_DISC - BUTTON.touch) / 2, width: BUTTON.touch }}
    >
      {children}
    </View>
  )
}
