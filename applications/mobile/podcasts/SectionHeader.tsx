// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { SectionHeader as Heading } from "@/apple-look/SectionHeader"
import { SPACE } from "@/apple-look/look"

import { usePageFrame } from "./usePageFrame"

/** The first heading of a page stands closer to the switch or the title above it. */
const FIRST = 20
/** The least that is free between a heading and what ends its row. */
const BEFORE_END = 16

/**
 * A section's heading, lined up with the page, with the room above and under it. With `onPress` it
 * has a chevron and opens the section's page. `line` is a quiet line under it, `end` stands at the
 * end of its row with its first words on the heading's baseline, and `first` is for the first
 * heading of a page.
 */
export function SectionHeader({
  title,
  onPress,
  line,
  end,
  first = false,
}: {
  title: string
  onPress?: () => void
  line?: string | undefined
  end?: ReactNode
  first?: boolean
}) {
  const { left, right } = usePageFrame()
  return (
    <View
      className={end ? "flex-row items-baseline justify-between" : ""}
      style={{
        columnGap: BEFORE_END,
        paddingLeft: left,
        paddingRight: right,
        paddingTop: first ? FIRST : SPACE.shelves,
        paddingBottom: SPACE.underHeading,
      }}
    >
      <Heading
        title={title}
        line={line}
        {...(onPress
          ? {
              onPress,
              accessibilityRole: "header" as const,
              accessibilityLabel: title,
            }
          : {})}
      />
      {end ? <View className="shrink">{end}</View> : null}
    </View>
  )
}
