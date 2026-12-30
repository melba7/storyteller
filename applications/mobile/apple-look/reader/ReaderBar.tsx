// LOFI-FORK: the reader's buttons (see docs/POLISH-DESIGN.md, FORK.md).
import { ALargeSmall, ChevronLeft, List, Sparkles } from "lucide-react-native"
import { View, type ViewStyle } from "react-native"

import { GlassCapsule } from "@/apple-look/GlassCapsule"
import { BUTTON } from "@/apple-look/look"
import { BookmarkItem } from "@/components/toolbarItems/BookmarkItem"
import { HideableView } from "@/components/ui/HideableView"
import { type Bookmark } from "@/database/bookmarks"
import { type BookWithRelations } from "@/database/books"
import { type useBookSounds } from "@/lofi/useBookSounds"

import { BarButton } from "./BarButton"
import { ReaderMore } from "./ReaderMore"
import {
  type OpenBook,
  leaveReader,
  openAsk,
  openContents,
  openReadingSettings,
} from "./readerLinks"
import { EDGE as STRIP_EDGE, type ReaderPlace, STRIP_STEP } from "./readerPlace"

const ROUND: ViewStyle = { width: BUTTON.height, height: BUTTON.height }
/** One button every 52 in the strip, as iOS has them there, and every 56 in a row. */
const IN_STRIP: ViewStyle = { width: BUTTON.height, height: STRIP_STEP }
const IN_ROW: ViewStyle = { width: 56, height: BUTTON.height }

/**
 * Back alone in a circle, and in one capsule Contents, the reading settings, Ask anything (in the
 * "…" menu in a closed phone's strip), the bookmark and "…".
 * They have the ink of the reading theme; only a bookmark that is set has the accent.
 */
export function ReaderBar({
  book,
  format,
  bar,
  hidden,
  activeBookmarks,
  ...more
}: {
  book: BookWithRelations
  format: OpenBook["format"]
  bar: ReaderPlace["bar"]
  hidden: boolean
  activeBookmarks: Bookmark[]
  scrolls: boolean
  sentences: boolean
  sounds: ReturnType<typeof useBookSounds>
  onScrolls: (scrolls: boolean) => void
}) {
  const open: OpenBook = { uuid: book.uuid, format }
  const inStrip = bar.kind === "strip"
  const box = inStrip ? IN_STRIP : IN_ROW
  return (
    <HideableView
      hidden={hidden}
      className={
        inStrip ? "absolute gap-3" : "absolute flex-row justify-between"
      }
      style={
        inStrip
          ? {
              top: bar.top,
              ...(bar.side === "left"
                ? { left: STRIP_EDGE }
                : { right: STRIP_EDGE }),
            }
          : { top: bar.top, left: bar.left, right: bar.right }
      }
    >
      <GlassCapsule>
        <BarButton
          symbol={{ name: "chevron.backward", fallback: ChevronLeft }}
          label="Back"
          style={ROUND}
          onPress={leaveReader}
        />
      </GlassCapsule>
      <GlassCapsule>
        <View className={inStrip ? "" : "flex-row px-1"}>
          <BarButton
            symbol={{ name: "list.bullet", fallback: List }}
            label="Contents"
            style={box}
            onPress={() => openContents(open)}
          />
          <BarButton
            symbol={{ name: "textformat.size", fallback: ALargeSmall }}
            label="Reading settings"
            style={box}
            onPress={() => openReadingSettings(open)}
          />
          {/* A closed phone's strip has no room for a fifth button: the "…" menu has it there. */}
          {inStrip ? null : (
            <BarButton
              symbol={{ name: "sparkles", fallback: Sparkles }}
              label="Ask anything"
              style={box}
              onPress={() => openAsk(open)}
            />
          )}
          <BookmarkItem activeBookmarks={activeBookmarks} box={box} />
          <ReaderMore
            book={book}
            format={format}
            style={box}
            ask={inStrip}
            {...more}
          />
        </View>
      </GlassCapsule>
    </HideableView>
  )
}
