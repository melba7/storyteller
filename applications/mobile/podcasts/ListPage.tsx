// LOFI-FORK: the page around a list (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack, useSegments } from "expo-router"
import { type ReactElement, type ReactNode } from "react"

import { Halves } from "@/apple-look/Halves"
import { type ListSource } from "@/modules/podcasts/listSource"

import { LibraryPane } from "./LibraryPane"
import { ScreenBar } from "./ScreenBar"

/**
 * What a list is told when it stands beside one of its episodes, in the right half of the open
 * phone. It is the same list then, without the page around it.
 */
export interface Beside {
  /** The episode at the left. Its row is marked. */
  chosen: string
  /** Called with the episode of a tapped row, in place of opening its page. */
  onChoose: (episodeId: string) => void
}

/**
 * A list's own page: the list, its title and the "…" menu with what is needed rarely. On the open
 * phone a list that was opened from Library stands in the right half and the Library's links in the
 * left one, so another list is one tap away.
 */
export function ListPage({
  source,
  title,
  menu,
  buttons,
  children,
}: {
  source: ListSource | "shows" | "new-playlist"
  title: string
  /**
   * The entries of the page's "…", each with a key; without any there is no such button. iOS's menu
   * finds its entries in an array, but not in a fragment.
   */
  menu?: readonly ReactElement[] | undefined
  /** Buttons that stand beside the "…". */
  buttons?: ReactNode
  children: ReactNode
}) {
  const inLibrary = useSegments().includes("(library)" as never)
  // All shows of another tab's shelf have the whole page.
  const whole = source === "shows" && !inLibrary
  return (
    <>
      {whole ? (
        children
      ) : (
        <Halves left={<LibraryPane chosen={source} />}>{children}</Halves>
      )}
      <ScreenBar
        large
        halves={!whole}
        title={title}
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
