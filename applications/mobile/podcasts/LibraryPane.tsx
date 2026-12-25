// LOFI-FORK: Podcasts' Library in the left half of the open iPhone Duo (see FORK.md).
import { Plus } from "lucide-react-native"
import { ScrollView, View } from "react-native"

import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { TapMenu } from "@/apple-look/TapMenu"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { useListPlace } from "@/apple-look/useListPlace"

import { LibraryHeading, LibraryLinks } from "./LibraryLinks"
import { RESULT_DISC } from "./ResultRow"
import { SFIcon } from "./SFIcon"
import {
  NEW_PLAYLIST,
  useLibraryLinks,
  useNewPlaylist,
  usePlaylistLinks,
} from "./useLibraryLinks"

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

/** The switch between the halves of the app, the links under it, and the playlists. */
export function LibraryTop({ chosen }: { chosen?: string | undefined }) {
  const links = useLibraryLinks(chosen)
  return (
    <View>
      <SectionSwitch current="podcasts" />
      <View className="pt-3">
        <LibraryLinks links={links} chosen={chosen} />
      </View>
      <Playlists chosen={chosen} />
    </View>
  )
}

function Playlists({ chosen }: { chosen: string | undefined }) {
  const links = usePlaylistLinks(chosen)
  return (
    <>
      <LibraryHeading title="Playlists">
        <NewPlaylistButton />
      </LibraryHeading>
      {/* Null until they are read, so that the quiet line never flashes. */}
      {links ? (
        <LibraryLinks
          links={links}
          chosen={chosen}
          empty="Lists you fill yourself or that fill themselves."
        />
      ) : null}
    </>
  )
}

/** The round "+" at the end of the heading, with the two kinds of playlist in its menu. */
function NewPlaylistButton() {
  const newPlaylist = useNewPlaylist()
  const tone = useTone()
  return (
    <TapMenu
      label="New Playlist"
      entries={[...NEW_PLAYLIST]}
      onSelect={newPlaylist}
      trigger={
        // 44 to touch, and the disc ends where the page's content does.
        <View
          className="items-end justify-center"
          style={{ width: BUTTON.touch, height: BUTTON.touch }}
        >
          <View
            className="items-center justify-center rounded-full"
            style={{
              width: RESULT_DISC,
              height: RESULT_DISC,
              backgroundColor: tone.pill,
            }}
          >
            <SFIcon name="plus" size={15} color={tone.accent} fallback={Plus} />
          </View>
        </View>
      }
    />
  )
}
