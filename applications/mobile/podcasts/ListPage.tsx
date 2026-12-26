// LOFI-FORK: the page around a list (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack } from "expo-router"
import { type ReactElement, type ReactNode, useMemo, useState } from "react"
import { View } from "react-native"

import { Halves, useHalf, useStandingFold } from "@/apple-look/Halves"
import { type ListSource } from "@/modules/podcasts/listSource"

import { EpisodePane } from "./EpisodePane"
import { LibraryPane } from "./LibraryPane"
import { ScreenBar } from "./ScreenBar"
import { useOwnTab } from "./ownTab"

/**
 * What a list is told when it stands beside one of its episodes, in the right half of the open
 * phone. A row of it then changes the episode and opens no page.
 */
export interface Beside {
  /** The episode at the left. Its row is marked. */
  chosen: string
  /** Called with the episode of a tapped row, in place of opening its page. */
  onChoose: (episodeId: string) => void
}

function useInLibrary() {
  return useOwnTab() === "(library)"
}

/**
 * For a list's own page on the open phone in another tab than Library: one of its episodes stands
 * at the left, the one that was tapped last or else `first`, the list's first one. Everywhere else
 * this is undefined, and a tap on a row opens the episode's page. The first one stays while the
 * list changes: Play in Up Next takes the episode out of the queue, not away from the left half.
 */
export function useOwnEpisode(
  first: string | null | undefined,
): Beside | undefined {
  const inLibrary = useInLibrary()
  const open = useStandingFold() !== null
  const inHalf = useHalf() !== null
  const [picked, onChoose] = useState<string | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const beside = open && !inHalf && !inLibrary
  const kept = beside ? (opened ?? first ?? null) : null
  if (kept !== opened) setOpened(kept)
  const chosen = picked ?? kept
  return useMemo(
    () => (beside && chosen ? { chosen, onChoose } : undefined),
    [beside, chosen],
  )
}

/**
 * A list's own page: the list, its title and the "…" menu with what is needed rarely. On the open
 * phone the list stands in the right half. In Library the links of Library are at the left, so
 * another list is one tap away; in another tab it is one of the list's episodes (`episode`).
 */
export function ListPage({
  source,
  title,
  left,
  menu,
  buttons,
  episode = null,
  children,
}: {
  source: ListSource | "shows" | "new-playlist"
  title: string
  /** Stands in place of Back: "Cancel" where the page saves something. */
  left?: ReactNode
  /**
   * The entries of the page's "…", each with a key; without any there is no such button. iOS's menu
   * finds its entries in an array, but not in a fragment.
   */
  menu?: readonly ReactElement[] | undefined
  /** Buttons that stand beside the "…". */
  buttons?: ReactNode
  /**
   * The episode beside the list outside Library, see `useOwnEpisode`. Undefined while the list is
   * read; without one (null) the list has the whole page.
   */
  episode?: string | null | undefined
  children: ReactNode
}) {
  const inLibrary = useInLibrary()
  const beside = inLibrary ? (
    <LibraryPane chosen={source} />
  ) : episode === null ? null : episode === undefined ? (
    <View />
  ) : (
    <EpisodePane id={episode} />
  )
  return (
    <>
      <Halves left={beside}>{children}</Halves>
      <ScreenBar
        large
        title={title}
        left={left}
        right={
          <>
            {buttons}
            {menu && menu.length > 0 ? (
              <Stack.Toolbar.Menu
                icon="ellipsis"
                accessibilityLabel={`More for ${title}`}
              >
                {menu}
              </Stack.Toolbar.Menu>
            ) : null}
          </>
        }
      />
    </>
  )
}
