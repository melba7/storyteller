// LOFI-FORK: a book on a shelf or in a grid (see docs/POLISH-DESIGN.md, FORK.md).
import { Check } from "lucide-react-native"
import { View } from "react-native"
import Svg from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { useAvailableFormats } from "@/hooks/useAvailableFormats"
import { PressableScale } from "@/podcasts/PressableScale"
import { useListStatusesQuery } from "@/store/localApi"

import { BookTileLink } from "../BookTileLink"
import { bookHref } from "../bookRoutes"
import { SPACE } from "../look"
import { useShownProgress } from "../useShownProgress"
import { BookCover } from "./BookCover"
import { CarryOnButton } from "./CarryOnButton"
import { Ring } from "./Ring"
import { bookMenu } from "./bookMenu"
import { coverHeight, coverKind } from "./bookSizes"
import { carryOn } from "./carryOn"
import { type TileWords, tileWords } from "./tileWords"
import { useBookActions } from "./useBookActions"

const SIGN = 12

/** The ring of a download, or the check of a book that is read. */
function Sign({ sign }: { sign: NonNullable<TileWords["sign"]> }) {
  const [track, fill] = useCSSVariable([
    "--color-border",
    "--color-primary",
  ]) as [string, string]
  if (sign === "read") {
    return (
      <Icon
        as={Check}
        size={SIGN + 1}
        strokeWidth={3}
        className="text-muted-foreground"
      />
    )
  }
  return (
    <Svg width={SIGN} height={SIGN}>
      <Ring side={SIGN} width={2} part={sign.ring} track={track} fill={fill} />
    </Svg>
  )
}

/** The title and one quiet line, also where they stand beside a cover. */
export function BookWords({
  title,
  words: { text, sign },
}: {
  title: string
  words: TileWords
}) {
  return (
    <>
      <Text variant="coverName" numberOfLines={2} maxFontSizeMultiplier={1.4}>
        {title}
      </Text>
      {text ? (
        <View className="flex-row items-center gap-1">
          {sign ? <Sign sign={sign} /> : null}
          <Text
            variant="caption"
            className="text-muted-foreground shrink"
            style={{ fontVariant: ["tabular-nums"] }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.4}
          >
            {text}
          </Text>
        </View>
      ) : null}
    </>
  )
}

/**
 * One cover, its title and one quiet line. A tap opens the book, holding it opens its menu, and the
 * button in the corner carries on the way the book was left. `room` is as high as the highest cover
 * of its row, so that all covers stand on one line. `tab` comes from `useBookTab()`.
 */
export function BookTile({
  book,
  width,
  room,
  tab,
}: {
  book: BookWithRelations
  width: number
  room: number
  tab: readonly string[]
}) {
  const { data: statuses = [] } = useListStatusesQuery()
  const available = useAvailableFormats(book)
  const act = useBookActions(book)
  const progress = useShownProgress(book)
  const words = tileWords(book, progress)
  const now = carryOn(book)?.now
  const height = coverHeight(width, coverKind(book))
  // VoiceOver reads the tile as one: what stands under its title comes after the label.
  const spoken = words.said ?? words.text

  return (
    <View style={{ width, paddingTop: Math.max(0, room - height) }}>
      <BookTileLink
        href={bookHref(tab, book.uuid)}
        entries={bookMenu(book, { statuses, available })}
        onSelect={act}
      >
        <PressableScale
          accessibilityLabel={`Open details for ${book.title}`}
          {...(spoken ? { accessibilityValue: { text: spoken } } : {})}
          accessibilityRole="link"
          style={{ width }}
        >
          <BookCover book={book} width={width} />
          <View style={{ paddingTop: SPACE.underCover }}>
            <BookWords title={book.title} words={words} />
          </View>
        </PressableScale>
      </BookTileLink>
      {now ? (
        <View
          pointerEvents="box-none"
          className="absolute bottom-auto left-0"
          style={{ top: Math.max(0, room - height), width, height }}
        >
          <CarryOnButton
            book={book}
            way={now}
            part={progress?.fraction ?? null}
          />
        </View>
      ) : null}
    </View>
  )
}
