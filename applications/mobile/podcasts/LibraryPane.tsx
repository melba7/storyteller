// LOFI-FORK: Podcasts' Library in the left half of the open iPhone Duo (see FORK.md).
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { useListPlace } from "@/apple-look/useListPlace"

import { LibraryLinks } from "./LibraryLinks"
import { PaneScroll } from "./PaneScroll"
import { useLibraryLinks } from "./useLibraryLinks"
import { usePageFrame } from "./usePageFrame"

/** The row of iOS's bar with the title. The left half has no bar that could tell its height. */
const TITLE_ROW = 58

/**
 * The Library's links beside its "Recently Updated" or beside a list that was opened from it, which
 * `chosen` names. Both draw the same half, so only the right one changes when a link is tapped.
 */
export function LibraryPane({ chosen }: { chosen?: string }) {
  const { top } = useSafeAreaInsets()
  const ground = useCSSVariable("--color-background") as string
  const place = useListPlace("library-links")
  return (
    <PaneScroll color={ground} barHeight={top + TITLE_ROW} {...place}>
      <PageTitle>Library</PageTitle>
      <LibraryTop chosen={chosen} />
    </PaneScroll>
  )
}

/** The switch between the halves of the app and the links under it. */
export function LibraryTop({ chosen }: { chosen?: string | undefined }) {
  const { left, right } = usePageFrame()
  const links = useLibraryLinks(chosen)
  return (
    <View>
      <SectionSwitch current="podcasts" />
      <View className="pt-3" style={{ paddingLeft: left, paddingRight: right }}>
        <LibraryLinks links={links} chosen={chosen} />
      </View>
    </View>
  )
}
