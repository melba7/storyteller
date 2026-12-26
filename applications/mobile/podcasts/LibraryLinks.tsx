// LOFI-FORK: the links at the top of a Library, in both halves of the app (see FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { BUTTON, SPACE } from "@/apple-look/look"
import { useFontScale } from "@/apple-look/useFontScale"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { Text } from "@/components/ui/text"
import { LINK_GAP, linkFrame, smallLinks } from "@/modules/podcasts/libraryView"
import { chunkRows } from "@/modules/podcasts/pageFrame"

import { type LibraryLink, LibraryRow } from "./LibraryRow"
import { useBigWords } from "./useBigWords"
import { usePageFrame } from "./usePageFrame"

/** The air that a heading's words have over and under them in a row as high as a finger needs. */
const AIR = 8
/** The same in a plain row of links. */
const ROW_AIR = 15

function useLinkFrame() {
  const fontScale = useFontScale()
  const bigWords = useBigWords()
  const bent = useHalfFolded()
  const frame = linkFrame(useWindowFrame(), fontScale, { bigWords, bent })
  return { ...frame, small: smallLinks(frame, fontScale) }
}

/**
 * A Library's links in the order given, between the page's sides: plain rows one under the other, or
 * capsules where the page has room for more than one beside each other. The one named by `chosen` is
 * the list at the right of the open phone.
 */
export function LibraryLinks({
  links,
  chosen,
  empty = "",
}: {
  links: readonly LibraryLink[]
  chosen?: string | undefined
  /** A quiet line for when there are no links. */
  empty?: string
}) {
  const frame = useLinkFrame()
  const rows = frame.columns === 1
  const sides = { paddingLeft: frame.left, paddingRight: frame.right }
  if (links.length === 0) {
    return (
      <Text
        variant="second"
        className="text-muted-foreground"
        style={[sides, { paddingBottom: rows ? ROW_AIR : 0 }]}
      >
        {empty}
      </Text>
    )
  }
  if (rows) {
    return (
      <View style={sides}>
        {links.map(({ id, ...link }, index) => (
          <LibraryRow
            key={id}
            {...link}
            chosen={id === chosen}
            // No line touches the ground of the chosen row, and none stands under the last one.
            line={
              index < links.length - 1 &&
              id !== chosen &&
              links[index + 1]?.id !== chosen
            }
          />
        ))}
      </View>
    )
  }
  return (
    <View style={{ gap: LINK_GAP }}>
      {chunkRows(links, frame.columns).map((row) => (
        <GridRow key={row[0]?.id} grid={frame} align="center">
          {row.map(({ id, ...link }) => (
            <LibraryRow
              key={id}
              {...link}
              shape={frame.small ? "small" : "capsule"}
              chosen={id === chosen}
            />
          ))}
        </GridRow>
      ))}
    </View>
  )
}

/**
 * The heading over what follows a Library's links: its playlists or collections, or its covers.
 * `children` stand at its right end, 44 high. It is as far from the words above it as one shelf is
 * from the next.
 */
export function LibraryHeading({
  title,
  covers = false,
  children,
}: {
  title: string
  /** Covers follow, not more links. */
  covers?: boolean
  children?: ReactNode
}) {
  const { left, right } = usePageFrame()
  const rows = useLinkFrame().columns === 1
  return (
    <View
      className="flex-row items-center"
      style={{
        minHeight: BUTTON.touch,
        marginTop: SPACE.shelves - AIR - (rows ? ROW_AIR : 0),
        marginBottom: rows && !covers ? 0 : SPACE.underHeading - AIR,
        paddingLeft: left,
        paddingRight: right,
      }}
    >
      <SectionHeader title={title} className="flex-1" />
      {children}
    </View>
  )
}
