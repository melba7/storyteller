// LOFI-FORK: how Books' Home begins (see docs/POLISH-DESIGN.md, FORK.md).
import { type HrefObject, useRouter } from "expo-router"
import { type ReactNode } from "react"
import { View } from "react-native"

import { useStandingFold } from "@/apple-look/Halves"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { PaneFrame, useWindowFrame } from "@/apple-look/WindowFrame"
import { BESIDE_CARD } from "@/apple-look/continueCard"
import { halvesOf } from "@/apple-look/foldRules"
import { BUTTON } from "@/apple-look/look"
import { type BookWithRelations } from "@/database/books"
import { pushOnce } from "@/modules/podcasts/routes"
import { Arrive } from "@/podcasts/Arrive"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BookRow } from "./BookRow"
import { CARD_ROWS, cardHeight } from "./bookSizes"
import { useBookTab } from "./useBookTab"
import { useCardCover } from "./useCardCover"

/**
 * The switch, and under it what `children` are: notes and the Continue card. On the open phone that
 * is the left half, and at its right the next books that are read (`beside`) stand as rows. Their
 * heading is level with the switch, and the rows are as high as the card. In every other window, and
 * without such books, the left column is the whole page.
 */
export function HomeTop({
  title,
  href,
  beside,
  children,
}: {
  /** The heading over the rows, and the page behind it. */
  title: string
  href: HrefObject | string
  beside: readonly BookWithRelations[]
  children: ReactNode
}) {
  const window = useWindowFrame()
  const fold = useStandingFold()
  const height = cardHeight(useCardCover())
  const halves =
    fold !== null && beside.length > 0 ? halvesOf(window, fold) : null
  return (
    <View className="flex-row">
      <PaneFrame room={halves?.left ?? window}>
        <View className="gap-4" style={{ width: halves?.left.width ?? "100%" }}>
          <SectionSwitch current="books" />
          {children}
        </View>
      </PaneFrame>
      {halves ? (
        <PaneFrame room={halves.right}>
          <Rows title={title} href={href} books={beside} height={height} />
        </PaneFrame>
      ) : null}
    </View>
  )
}

function Rows({
  title,
  href,
  books,
  height,
}: {
  title: string
  href: HrefObject | string
  books: readonly BookWithRelations[]
  /** How high the card is that they stand beside. */
  height: number
}) {
  const router = useRouter()
  const tab = useBookTab()
  const { width } = usePageFrame()
  return (
    <Arrive>
      {/* The left column ends at the fold. What this half keeps free at its side begins there. */}
      <View className="gap-4" style={{ marginLeft: CARD_ROWS.side, width }}>
        <View className="justify-center" style={{ minHeight: BUTTON.touch }}>
          <SectionHeader
            title={title}
            accessibilityLabel={`View all ${title} books`}
            onPress={() => pushOnce(router, href)}
          />
        </View>
        <View
          className={books.length === BESIDE_CARD ? "justify-between" : ""}
          style={{ minHeight: height, gap: CARD_ROWS.gap }}
        >
          {books.map((book) => (
            <BookRow
              key={book.uuid}
              book={book}
              width={width}
              cover={CARD_ROWS.cover}
              tab={tab}
            />
          ))}
        </View>
      </View>
    </Arrive>
  )
}
