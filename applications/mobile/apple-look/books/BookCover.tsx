// LOFI-FORK: one cover of a book, in its own shape (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { COVER_SHADOW, RADIUS } from "@/apple-look/look"
import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { type BookWithRelations } from "@/database/books"

import { type CoverKind, coverHeight, coverKind } from "./bookSizes"

/**
 * The cover, whole and alone: a book with a text has a book's cover, one that is only heard a
 * square one. `alone` gives it the soft shadow of a cover that stands by itself on a page.
 */
export function BookCover({
  book,
  width,
  alone = false,
  radius: corners,
}: {
  book: BookWithRelations
  width: number
  alone?: boolean
  radius?: number
}) {
  const radius = corners ?? (width > 100 ? RADIUS.cover : RADIUS.smallCover)
  const kind: CoverKind = coverKind(book)
  const size = { width, height: coverHeight(width, kind) }
  return (
    <View
      style={[
        size,
        { borderRadius: radius, borderCurve: "continuous" },
        alone ? { boxShadow: COVER_SHADOW } : null,
      ]}
    >
      {/* The ground is what shows while the picture is on its way, and where there is none. */}
      <View
        className="bg-secondary flex-1 overflow-hidden"
        style={{ borderRadius: radius, borderCurve: "continuous" }}
      >
        {kind === "text" ? (
          <EbookCover book={book} />
        ) : (
          <AudiobookCover book={book} />
        )}
      </View>
    </View>
  )
}
