// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { SectionHeader as Heading } from "@/apple-look/SectionHeader"
import { SPACE } from "@/apple-look/look"

import { usePageFrame } from "./usePageFrame"

/** The first heading of a page stands closer to the switch or the title above it. */
const FIRST = 20

/**
 * A section's heading, lined up with the page, with the room above and under it. With `onPress` it
 * has a chevron and opens the section's page. `line` is a quiet line under it, and `first` is for
 * the first heading of a page.
 */
export function SectionHeader({
  title,
  onPress,
  line,
  first = false,
}: {
  title: string
  onPress?: () => void
  line?: string | undefined
  first?: boolean
}) {
  const { left, right } = usePageFrame()
  return (
    <View
      style={{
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
    </View>
  )
}
