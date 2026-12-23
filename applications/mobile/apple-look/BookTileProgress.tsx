// LOFI-FORK: what stands under a book's cover in a shelf or a grid (see FORK.md).
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"

import { ThinBar } from "./ThinBar"
import { tileLine } from "./continueCard"
import { useShownProgress } from "./useShownProgress"

/**
 * The thin bar, the title and one more line: how far one is in a book that is begun, else its
 * author. The bar's room is kept in every tile, so the titles of a row stay level.
 */
export function BookTileProgress({
  book,
  width,
}: {
  book: BookWithRelations
  width: number
}) {
  const titleFontSize = Math.max(12, Math.min(15, Math.round(width * 0.13)))
  const lineFontSize = Math.max(11, Math.min(13, Math.round(width * 0.112)))
  // Heights of their own: with the 24 pt of a body text the lines fell apart.
  const titleStyle = { fontSize: titleFontSize, lineHeight: titleFontSize + 5 }
  const lineStyle = { fontSize: lineFontSize, lineHeight: lineFontSize + 5 }
  const progress = useShownProgress(book)

  return (
    <View style={{ width }}>
      <View className="mt-1 h-[3px]">
        {progress ? <ThinBar fraction={progress.fraction} /> : null}
      </View>
      <Text
        className="mt-1 font-semibold"
        // Capped and given a third line: at the largest sizes two lines held one word.
        numberOfLines={3}
        maxFontSizeMultiplier={1.4}
        style={titleStyle}
      >
        {book.title}
      </Text>
      {progress ? (
        <Text
          className="text-muted-foreground"
          // A second line at large text, so the time is never cut off.
          numberOfLines={2}
          maxFontSizeMultiplier={1.6}
          style={{ ...lineStyle, fontVariant: ["tabular-nums"] }}
        >
          {tileLine(progress.line)}
        </Text>
      ) : (
        <Text
          className="text-muted-foreground"
          numberOfLines={2}
          maxFontSizeMultiplier={1.4}
          style={lineStyle}
        >
          {book.authors[0]?.name}
        </Text>
      )}
    </View>
  )
}
