// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ReactNode } from "react"
import { ActivityIndicator, StyleSheet, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useTone } from "@/apple-look/Tone"
import { BUTTON, RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"

import { Artwork } from "./Artwork"
import { usePageFrame } from "./usePageFrame"
import { TILE_MAX_SCALE, useTileScale } from "./useTileScale"

/** The side of a result's cover, and how far its words stand from it. */
const COVER = 68
const GAP = 11
/** What a row keeps free over and under itself. */
const AROUND = 11
/** A name of two lines and the quiet line, as high as their text style is. */
const WORDS = 3 * 19.67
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

/** A result's cover and words: the name on up to two lines and a quiet line. */
export function ResultWords({
  imageUrl,
  title,
  line,
}: {
  imageUrl: string | null
  title: string
  line: string
}) {
  return (
    <>
      <Artwork uri={imageUrl} size={COVER} className="rounded-[5px] border-0" />
      <View className="flex-1">
        <Text
          variant="second"
          className="text-foreground"
          numberOfLines={2}
          maxFontSizeMultiplier={TILE_MAX_SCALE}
        >
          {title}
        </Text>
        {line ? (
          <Text
            variant="second"
            className="text-muted-foreground"
            numberOfLines={1}
            maxFontSizeMultiplier={TILE_MAX_SCALE}
          >
            {line}
          </Text>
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

/** The faint line under a result, over its whole width. */
export function ResultLine() {
  return (
    <View
      pointerEvents="none"
      className="bg-border absolute right-0 bottom-0 left-0"
      style={{ height: StyleSheet.hairlineWidth }}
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

/** The shape of one result, for a `SkeletonGroup`. */
export function ResultShape({ ranked = false }: { ranked?: boolean }) {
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
      <Skeleton
        width={RESULT_DISC}
        height={RESULT_DISC}
        radius={RESULT_DISC / 2}
      />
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
