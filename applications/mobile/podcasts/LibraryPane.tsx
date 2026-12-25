// LOFI-FORK: Podcasts' Library in the left half of the open iPhone Duo (see FORK.md).
import { ScrollView, View } from "react-native"

import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { useListPlace } from "@/apple-look/useListPlace"

import { LibraryLinks } from "./LibraryLinks"
import { useLibraryLinks } from "./useLibraryLinks"
import { usePageFrame } from "./usePageFrame"

/**
 * The Library's links beside its "Recently Updated" or beside a list that was opened from it, which
 * `chosen` names. Both draw the same half, so only the right one changes when a link is tapped.
 */
export function LibraryPane({ chosen }: { chosen?: string }) {
  const place = useListPlace("library-links")
  return (
    <ScrollView
      className="bg-background flex-1"
      contentInsetAdjustmentBehavior="automatic"
      {...place}
      contentContainerStyle={{ paddingBottom: 24 }}
    >
      <PageTitle>Library</PageTitle>
      <LibraryTop chosen={chosen} />
    </ScrollView>
  )
}

/** The switch between the halves of the app and the links under it. */
export function LibraryTop({ chosen }: { chosen?: string | undefined }) {
  const { left, right } = usePageFrame()
  const links = useLibraryLinks(chosen)
  return (
    <View className="pt-1">
      <SectionSwitch current="podcasts" />
      <View className="pt-3" style={{ paddingLeft: left, paddingRight: right }}>
        <LibraryLinks links={links} chosen={chosen} />
      </View>
    </View>
  )
}
