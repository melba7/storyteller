// LOFI-FORK: the shapes of a book's page while the book is read (see FORK.md).
import { ScrollView, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { useEpisodeTop } from "@/podcasts/EpisodePane"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { LowWords } from "./LowWords"
import { BESIDE, OVER_TITLE, pageCover } from "./bookPage"
import { useLowCover } from "./useLowCover"

/** The cover and the pill, in grey. */
function Head({ beside = false }: { beside?: boolean }) {
  const { height } = useWindowFrame()
  const { left, right, width } = usePageFrame()
  const cover = pageCover({ width, height }, "text", beside)
  return (
    <View
      className="items-center"
      style={{
        paddingLeft: left,
        paddingRight: right,
        gap: beside ? BESIDE.underCover : SPACE.gridRows,
      }}
    >
      <Skeleton width={cover} height={(cover * 3) / 2} radius={RADIUS.cover} />
      <Skeleton
        width={BUTTON.pillWidth}
        height={BUTTON.height}
        radius={BUTTON.height / 2}
      />
    </View>
  )
}

/** The title, the names and the first lines of the text, in grey. */
function Words() {
  const { left, right } = usePageFrame()
  return (
    <View
      className="gap-3 pt-1.5"
      style={{ paddingLeft: left, paddingRight: right }}
    >
      <Skeleton height={18} width="60%" />
      <Skeleton height={12} width="40%" />
      <Skeleton height={12} width="100%" />
      <Skeleton height={12} width="100%" />
    </View>
  )
}

/** Seen only when a book is opened from outside, before the library is read. They stand still. */
export function BookPageSkeleton() {
  const beside = useStandingFold() !== null
  const { marginTop, barHeight } = useEpisodeTop()
  const low = useLowCover("text")
  return (
    <Halves
      left={
        <View
          className="bg-background flex-1"
          style={{ paddingTop: BESIDE.cover }}
        >
          <SkeletonGroup>
            <Head beside />
          </SkeletonGroup>
        </View>
      }
    >
      <ScrollView
        className="bg-background flex-1"
        contentInsetAdjustmentBehavior="automatic"
      >
        <View
          style={{
            marginTop: beside
              ? BESIDE.title - barHeight
              : (low?.top ?? marginTop),
          }}
        >
          <SkeletonGroup>
            {beside ? null : low ? (
              <View className="absolute" style={{ left: low.left }}>
                <Skeleton
                  width={low.cover}
                  height={(low.cover * 3) / 2}
                  radius={RADIUS.cover}
                />
              </View>
            ) : (
              <View style={{ paddingBottom: OVER_TITLE }}>
                <Head />
              </View>
            )}
            <LowWords room={low?.words}>
              <Words />
            </LowWords>
          </SkeletonGroup>
        </View>
      </ScrollView>
    </Halves>
  )
}
