// LOFI-FORK: the links at the top of a Library, in both halves of the app (see FORK.md).
import { View, useWindowDimensions } from "react-native"

import { TapMenu } from "@/apple-look/TapMenu"
import { LINK_GAP, linkColumns } from "@/modules/podcasts/libraryView"
import { chunkRows } from "@/modules/podcasts/pageFrame"

import { type LibraryLink, LibraryRow } from "./LibraryRow"
import { usePageFrame } from "./usePageFrame"

/** One link as a row or a capsule. A link with a menu opens that instead of a page. */
function Link({
  link: { id: _, menu, ...link },
  ...look
}: {
  link: LibraryLink
  shape: "row" | "capsule"
  chosen: boolean
  line: boolean
}) {
  const row = <LibraryRow {...link} {...look} />
  if (!menu) return row
  return (
    <TapMenu
      trigger={row}
      label={link.title}
      entries={menu.entries}
      onSelect={menu.onSelect}
    />
  )
}

/**
 * A Library's links in the order given: plain rows one under the other, or two columns of capsules
 * where the page has room for them (the open phone held upright, an iPhone on its side). The one
 * named by `chosen` is the list at the right of the open phone.
 */
export function LibraryLinks({
  links,
  chosen,
}: {
  links: readonly LibraryLink[]
  chosen?: string | undefined
}) {
  const { fontScale } = useWindowDimensions()
  const { width } = usePageFrame()
  if (linkColumns(width, fontScale) === 1) {
    return (
      <View>
        {links.map((link, index) => (
          <Link
            key={link.id}
            link={link}
            shape="row"
            chosen={link.id === chosen}
            // No line touches the ground of the chosen row, and none stands under the last one.
            line={
              index < links.length - 1 &&
              link.id !== chosen &&
              links[index + 1]?.id !== chosen
            }
          />
        ))}
      </View>
    )
  }
  return (
    <View style={{ gap: LINK_GAP }}>
      {chunkRows(links, 2).map((pair) => (
        <View key={pair[0]?.id} className="flex-row" style={{ gap: LINK_GAP }}>
          {pair.map((link) => (
            <View key={link.id} className="flex-1">
              <Link
                link={link}
                shape="capsule"
                chosen={link.id === chosen}
                line={false}
              />
            </View>
          ))}
          {pair.length === 1 ? <View className="flex-1" /> : null}
        </View>
      ))}
    </View>
  )
}
