import { type HrefObject, useRouter } from "expo-router"
import { FlatList } from "react-native-gesture-handler"

import { SectionHeader } from "@/apple-look/SectionHeader"
import { bookCoverSize } from "@/apple-look/skeletonSizes"
import { type BookWithRelations } from "@/database/books"
import { pushOnce } from "@/modules/podcasts/routes"
import { Arrive } from "@/podcasts/Arrive"
import { ShelfRoom } from "@/podcasts/ShelfRoom"
import { useShelfFrame } from "@/podcasts/usePageFrame"

import { BookThumbnail } from "./BookThumbnail"
import { Stack } from "./ui/Stack"

// A tile and the gap-3 after it.
const TILE_STEP = bookCoverSize().width + 12

interface Props {
  label: string
  href?: string | HrefObject | undefined
  books: BookWithRelations[]
}

export function Shelf({ label, href, books }: Props) {
  const router = useRouter()
  const { inside } = useShelfFrame()

  if (!books.length) return null

  return (
    <Arrive>
    <Stack>
      <SectionHeader
        title={label}
        // As far over the tiles as in the podcasts part, and 44 pt high for the finger.
        className="px-safe-or-4 plus:px-safe-or-5 -mt-1 pt-1 pb-3"
        {...(href
          ? {
              accessibilityLabel: `View all ${label} books`,
              onPress: () => pushOnce(router, href),
            }
          : {})}
      />

      <ShelfRoom>
        <FlatList
          horizontal
          data={books.slice(0, 25)}
          keyExtractor={(book) => book.uuid}
          contentContainerClassName="gap-3"
          contentContainerStyle={inside}
          initialNumToRender={4}
          windowSize={3}
          getItemLayout={(_, index) => ({
            length: TILE_STEP,
            // The cells begin after the list's own side room.
            offset: inside.paddingLeft + TILE_STEP * index,
            index,
          })}
          renderItem={({ item: book }) => <BookThumbnail book={book} />}
        />
      </ShelfRoom>
    </Stack>
    </Arrive>
  )
}
