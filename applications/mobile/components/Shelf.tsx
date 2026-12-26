import { type HrefObject, useRouter } from "expo-router"
import { View } from "react-native"
import { FlatList } from "react-native-gesture-handler"

import { SectionHeader } from "@/apple-look/SectionHeader"
import { useTone } from "@/apple-look/Tone"
import { rowOfCovers } from "@/apple-look/books/bookSizes"
import { type About } from "@/apple-look/books/tileWords"
import { useBookTab } from "@/apple-look/books/useBookTab"
import { useMarksTexts } from "@/apple-look/books/useMarksTexts"
import { SPACE } from "@/apple-look/look"
import { type BookWithRelations } from "@/database/books"
import { pushOnce } from "@/modules/podcasts/routes"
import { Arrive } from "@/podcasts/Arrive"
import { ShelfRoom } from "@/podcasts/ShelfRoom"
import {
  usePageFrame,
  useShelfFrame,
  useShelfTile,
} from "@/podcasts/usePageFrame"

import { BookThumbnail } from "./BookThumbnail"

/** How many books a shelf shows. The page behind its heading has them all. */
const MOST = 25

interface Props {
  label: string
  href?: string | HrefObject | undefined
  books: BookWithRelations[]
  /** The author or the series that the heading names, which no line under a cover repeats. */
  about?: About | undefined
  /** The covers have the round button that goes on with the book (Home's "Currently Reading"). */
  button?: boolean
}

export function Shelf({ label, href, books, about, button = false }: Props) {
  const router = useRouter()
  const tab = useBookTab()
  const marks = useMarksTexts()
  const { left, right } = usePageFrame()
  const { inside } = useShelfFrame()
  const { width, gap, step } = useShelfTile("book")
  const shown = books.slice(0, MOST)
  const room = rowOfCovers(shown, width)
  // On a page in a cover's colour the words take their colours from it.
  const tone = useTone()

  if (!shown.length) return null

  return (
    <Arrive>
      <View style={{ paddingLeft: left, paddingRight: right }}>
        <SectionHeader
          title={label}
          {...(href
            ? {
                accessibilityLabel: `View all ${label} books`,
                onPress: () => pushOnce(router, href),
              }
            : {})}
        />
      </View>
      <ShelfRoom>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={shown}
          // A shelf draws its covers again when their size changes, the room over them or the page.
          extraData={`${width} ${room} ${tone.page} ${marks}`}
          keyExtractor={(book) => book.uuid}
          contentContainerStyle={[
            inside,
            { gap, paddingTop: SPACE.underHeading },
          ]}
          initialNumToRender={4}
          windowSize={3}
          getItemLayout={(_, index) => ({
            length: step,
            // The cells begin after the list's own side room.
            offset: inside.paddingLeft + step * index,
            index,
          })}
          renderItem={({ item: book }) => (
            <BookThumbnail
              book={book}
              width={width}
              room={room}
              tab={tab}
              about={about}
              tone={tone.kind === "cover" ? tone : undefined}
              button={button}
              marks={marks}
            />
          )}
        />
      </ShelfRoom>
    </Arrive>
  )
}
