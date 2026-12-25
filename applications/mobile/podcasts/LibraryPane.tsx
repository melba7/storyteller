// LOFI-FORK: Podcasts' Library in the left half of the open iPhone Duo (see FORK.md).
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { useListPlace } from "@/apple-look/useListPlace"

import { LibraryLinks } from "./LibraryLinks"
import { PaneScroll } from "./PaneScroll"
import { useLibraryLinks } from "./useLibraryLinks"
import { usePageFrame } from "./usePageFrame"

/** Where iOS's bar ends on the open phone, from the glass's edge: the right half begins there. */
export const UNDER_BAR = 82

/**
 * The Library's links beside its "Recently Updated" or beside a list that was opened from it, which
 * `chosen` names. Both draw the same half, so only the right one changes when a link is tapped.
 */
export function LibraryPane({ chosen }: { chosen?: string }) {
  const ground = useCSSVariable("--color-background") as string
  const place = useListPlace("library-links")
  return (
    <PaneScroll color={ground} barHeight={UNDER_BAR} {...place}>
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
