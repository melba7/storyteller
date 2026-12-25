// LOFI-FORK: the shapes of a book's page while the book is read (see FORK.md).
import { ScrollView, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { useEpisodeTop } from "@/podcasts/EpisodePane"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BookTop } from "./BookTop"
import { coverHeight } from "./bookSizes"
import { BESIDE, OVER_TITLE, pageCover } from "./pageLayout"
import { useWideTop } from "./useWideTop"

/** The cover and the pill, in grey. */
function Head({ beside = false }: { beside?: boolean }) {
  const { height } = useWindowFrame()
  const { width } = usePageFrame()
  const wide = useWideTop("text")
  const cover = wide?.cover ?? pageCover({ width, height }, "text", beside)
  return (
    <View
      className="items-center"
      style={{
        width: wide?.column,
        gap: beside ? BESIDE.underCover : SPACE.gridRows,
      }}
    >
      <Skeleton
        width={cover}
        height={coverHeight(cover, "text")}
        radius={RADIUS.cover}
      />
      <Skeleton
        width={wide?.column ?? BUTTON.pillWidth}
        height={BUTTON.height}
        radius={BUTTON.height / 2}
      />
    </View>
  )
}

/** The title, the names and the first lines of the text, in grey. */
function Words() {
  return (
    <View className="gap-3 pt-1.5">
      <Skeleton height={18} width="60%" />
      <Skeleton height={12} width="80%" />
      <Skeleton height={12} width="100%" />
      <Skeleton height={12} width="100%" />
    </View>
  )
}

/** Seen only when a book is opened from outside, before the library is read. They stand still. */
export function BookPageSkeleton() {
  const beside = useStandingFold() !== null
  const { marginTop, barHeight } = useEpisodeTop()
  const wide = useWideTop("text")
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
        <SkeletonGroup>
          <BookTop
            top={beside ? 0 : (wide?.top ?? marginTop)}
            title={beside ? BESIDE.title - barHeight : OVER_TITLE}
            wide={wide}
            head={beside ? null : <Head />}
          >
            <Words />
          </BookTop>
        </SkeletonGroup>
      </ScrollView>
    </Halves>
  )
}
