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
 * is the left half, and at its right the next books that are read (`beside`) stand as rows: their
 * heading in the switch's row, and they themselves from the upper edge of what is under the switch.
 * In every other window, and without such books, the left column is the whole page.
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
  const left = halves?.left ?? window
  const column = { width: halves ? left.width : ("100%" as const) }
  return (
    <View>
      <View className="flex-row">
        <PaneFrame room={left}>
          <View style={column}>
            <SectionSwitch current="books" />
          </View>
        </PaneFrame>
        {halves ? (
          <PaneFrame room={halves.right}>
            <Heading title={title} href={href} />
          </PaneFrame>
        ) : null}
      </View>
      <View className="flex-row">
        <PaneFrame room={left}>
          <View className="gap-4" style={column}>
            {/* Keeps what follows away from the switch. Where nothing follows it takes no room. */}
            <View />
            {children}
          </View>
        </PaneFrame>
        {halves ? (
          <PaneFrame room={halves.right}>
            <Rows books={beside} height={height} />
          </PaneFrame>
        ) : null}
      </View>
    </View>
  )
}

/** What a view of the right half keeps free at its left, where the left column ends at the fold. */
const besideFold = { marginLeft: CARD_ROWS.side }

/** The heading, 44 to touch, in the middle of its row. */
function Heading({
  title,
  href,
}: {
  title: string
  href: HrefObject | string
}) {
  const router = useRouter()
  const { width } = usePageFrame()
  return (
    <Arrive>
      <View className="grow justify-center" style={[besideFold, { width }]}>
        <SectionHeader
          title={title}
          className="py-2"
          accessibilityLabel={`View all ${title} books`}
          onPress={() => pushOnce(router, href)}
        />
      </View>
    </Arrive>
  )
}

function Rows({
  books,
  height,
}: {
  books: readonly BookWithRelations[]
  /** How high the card is that they stand beside. */
  height: number
}) {
  const tab = useBookTab()
  const { width } = usePageFrame()
  return (
    <Arrive>
      <View className="pt-4" style={[besideFold, { width }]}>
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
