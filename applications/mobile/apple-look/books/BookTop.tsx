// LOFI-FORK: the first part of a book's page: its cover with the buttons, and the words (see
// docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { PaneFrame, useWindowFrame } from "@/apple-look/WindowFrame"
import { lyingFold } from "@/apple-look/foldRules"
import { SPACE } from "@/apple-look/look"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { type BookWithRelations } from "@/database/books"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BookCover } from "./BookCover"
import { coverKind } from "./bookSizes"
import { BESIDE, COLUMN, overButtons, pageCover } from "./pageLayout"
import { type WidePlace } from "./useWideTop"

/** What a line of the title has over its capitals, which begin on the line of the cover's edge. */
const TITLE_AIR = 6

/**
 * The cover, alone, and right under it the buttons, in every position. `wide` is their place beside
 * the words, and with `beside` they have the left half of the open phone.
 */
export function BookHead({
  book,
  wide = null,
  beside = false,
  children,
}: {
  book: BookWithRelations
  wide?: WidePlace | null
  beside?: boolean
  children: ReactNode
}) {
  const window = useWindowFrame()
  const { width } = usePageFrame()
  const bent = useHalfFolded()
  const cover =
    wide?.cover ??
    pageCover({ width, height: window.height }, coverKind(book), beside)
  const gap = beside
    ? BESIDE.underCover
    : wide
      ? overButtons(wide.end, bent ? lyingFold(window) : null)
      : SPACE.gridRows
  return (
    <View className="items-center" style={{ width: wide?.column, gap }}>
      <View pointerEvents="none">
        <BookCover alone book={book} width={cover} />
      </View>
      {children}
    </View>
  )
}

/**
 * The words (`children`) under the cover, or on a wide page beside it. `head` is null where the
 * cover has a half of its own. The words keep their place in here, so a text that was opened stays
 * open when the phone is folded. This asks for its room itself: on the open phone it stands in the
 * right half, and the page around the halves only knows the whole window.
 */
export function BookTop({
  top,
  wide,
  title,
  head,
  children,
}: {
  /** Where all of it starts, counted from where the page begins under its bar. */
  top: number
  wide: WidePlace | null
  /** Between the head, or `top`, and the title. */
  title: number
  head: ReactNode
  children: ReactNode
}) {
  const own = useWindowFrame()
  const { left, right } = usePageFrame()
  return (
    <View
      style={{
        flexDirection: wide ? "row" : "column",
        paddingLeft: left,
        paddingRight: right,
        marginTop: top,
      }}
    >
      {head}
      <View
        style={
          wide
            ? {
                // Not only `flex`. While the phone turns, the halves' sides stand in the new width
                // for a moment. React Native kept how high the words were then, and took it for
                // their width.
                width: wide.words,
                marginLeft: COLUMN.gap,
                marginTop: -TITLE_AIR,
              }
            : { marginTop: title }
        }
      >
        <PaneFrame room={wide?.room ?? own}>{children}</PaneFrame>
      </View>
    </View>
  )
}
