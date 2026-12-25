// LOFI-FORK: the reader before its book is there, and when it will not come (see
// docs/POLISH-DESIGN.md, FORK.md).
import { router } from "expo-router"
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { BookX, ChevronLeft } from "lucide-react-native"
import { useEffect, useState } from "react"
import { ScrollView, View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { GlassCapsule } from "@/apple-look/GlassCapsule"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { leaveForBook, leaveForLibrary } from "@/apple-look/goToSection"
import { BUTTON } from "@/apple-look/look"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { EmptyState } from "@/podcasts/EmptyState"
import { type UUID } from "@/uuid"

import { BarButton } from "./BarButton"
import { leaveReader } from "./readerLinks"
import { type ReaderPlace, messageRoom, readerPlace } from "./readerPlace"

/** Most books are there sooner, and shapes that come and go at once only flicker. */
const SHAPES_AFTER_MS = 400

/** How far the lines of three paragraphs reach, in parts of the page's width. */
const PARAGRAPHS = [
  [100, 100, 100, 100, 62],
  [100, 100, 100, 38],
  [100, 100, 100, 100, 100, 74],
]

const PROBLEMS = {
  missing: {
    title: "Book Not Found",
    body: "It may have been removed from this phone or from your book server.",
  },
  broken: {
    title: "This Book Didn’t Open",
    body: "Its files may be damaged. Remove it on its page, then add it again.",
  },
}
export type ReaderProblem = keyof typeof PROBLEMS

/** The words of a page as still, quiet lines. */
function Lines() {
  return (
    <View className="flex-1 gap-6 overflow-hidden px-7 pt-14">
      {PARAGRAPHS.map((lines, paragraph) => (
        <View key={paragraph} className="gap-3.5">
          {lines.map((width, line) => (
            <Skeleton key={line} width={`${width}%`} height={11} radius={4} />
          ))}
        </View>
      ))}
    </View>
  )
}

/** The way back at the reader's own place for it. No swipe leaves the reader. */
function WayBack({ bar }: { bar: ReaderPlace["bar"] }) {
  return (
    <View
      className="absolute"
      style={
        bar.kind === "row" || bar.side === "left"
          ? { top: bar.top, left: bar.kind === "row" ? bar.left : 24 }
          : { top: bar.top, right: 24 }
      }
    >
      <GlassCapsule>
        <BarButton
          symbol={{ name: "chevron.backward", fallback: ChevronLeft }}
          label="Back"
          style={{ width: BUTTON.height, height: BUTTON.height }}
          onPress={leaveReader}
        />
      </GlassCapsule>
    </View>
  )
}

const padding = (room: ReaderPlace["page"]) => ({
  paddingTop: room.top,
  paddingBottom: room.bottom,
  paddingLeft: room.left,
  paddingRight: room.right,
})

/** The reading theme's paper, with quiet lines when the book takes long, or with what went wrong. */
export function ReaderWaiting({
  uuid,
  problem = null,
}: {
  uuid: UUID
  problem?: ReaderProblem | null
}) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const edge = useVerticalBarEdgeIOS()
  const bent = useHalfFolded()
  const place = readerPlace({ width, height }, insets, edge)
  const [late, setLate] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), SHAPES_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  const { page, fold } = place
  return (
    <View className="bg-background flex-1">
      {problem ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            ...padding(messageRoom({ width, height }, insets, edge, bent)),
          }}
          contentInsetAdjustmentBehavior="never"
          alwaysBounceVertical={false}
        >
          <EmptyState
            icon={BookX}
            tone="error"
            {...PROBLEMS[problem]}
            action={
              problem === "broken"
                ? {
                    label: "Go to Book",
                    onPress: () => leaveForBook(router, uuid),
                  }
                : {
                    label: "Go to Library",
                    onPress: () => leaveForLibrary(router),
                  }
            }
          />
        </ScrollView>
      ) : late ? (
        <View className="flex-1" style={padding(page)}>
          <SkeletonGroup className="flex-1 flex-row">
            <Lines />
            {fold === null ? null : <Lines />}
          </SkeletonGroup>
        </View>
      ) : null}
      <WayBack bar={place.bar} />
    </View>
  )
}
