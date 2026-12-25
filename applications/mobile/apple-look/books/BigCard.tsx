// LOFI-FORK: the card of the book Mo is in (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { BookOpen, Headphones, Play } from "lucide-react-native"
import { Pressable, View } from "react-native"

import { MainPill, RoundButton } from "@/apple-look/Buttons"
import { ToneProvider, useTone } from "@/apple-look/Tone"
import { bookHref } from "@/apple-look/bookRoutes"
import { RADIUS } from "@/apple-look/look"
import { useShownProgress } from "@/apple-look/useShownProgress"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { pushOnce, timedPress } from "@/modules/podcasts/routes"
import { useGetBookQuery } from "@/store/localApi"

import { BookCover } from "./BookCover"
import { CARD, cardPlan, coverKind } from "./bookSizes"
import { type Way } from "./carryOn"
import { chapterName } from "./chapterName"
import { useBookColors } from "./useBookColors"
import { useBookTab } from "./useBookTab"
import { useCarryOn } from "./useCarryOn"

interface Props {
  book: BookWithRelations
  /** The way the book was left, and the other one where the phone has it. */
  now: Way
  other?: Way
  /** How wide the card is. */
  room: number
  /** How wide the covers of the page's shelves are. The card's is as large. */
  tile: number
}

const LISTEN = { name: "headphones", fallback: Headphones } as const
const READ = { name: "book", fallback: BookOpen } as const
const PLAY = { name: "play.fill", fallback: Play, filled: true } as const

/**
 * A book in its cover's colour, laid out the same way in every window: the cover, at its right the
 * words, and under them the buttons, level with the cover's lower edge. A tap on the card opens the
 * book's page, the white pill carries on the way it was left and the circle opens it the other way.
 */
export function BigCard(props: Props) {
  const colors = useBookColors(props.book)
  return (
    <ToneProvider cover={colors?.card ?? null}>
      <Face {...props} />
    </ToneProvider>
  )
}

function Face({ book, now, other, room, tile }: Props) {
  const router = useRouter()
  const tab = useBookTab()
  const carryOn = useCarryOn()
  const tone = useTone()
  // The library's list knows no chapters and no lengths, so the one book on the card is read whole.
  const { data, isLoading } = useGetBookQuery({ uuid: book.uuid })
  const whole = data ?? book
  const progress = useShownProgress(whole)
  // "35% · 6h 2m left": the time says it where the phone knows it.
  const [percent, left = `${percent} read`] = progress?.line.split(" · ") ?? []
  const facts = [
    chapterName(whole) ?? book.authors[0]?.name,
    // Its place stays free until the time is known, or "9% read" would turn into it.
    progress ? (isLoading ? "\u00a0" : left) : null,
  ].filter((fact) => fact != null)

  const press = (way: Way) => () => carryOn(book, way)
  const { cover, inner, pill } = cardPlan(room, tile, {
    kind: coverKind(book),
    buttons: other ? 2 : 1,
  })
  return (
    <View
      className="flex-row"
      style={{
        borderRadius: RADIUS.card,
        borderCurve: "continuous",
        padding: CARD.padding,
        gap: CARD.gap,
        backgroundColor: tone.kind === "cover" ? tone.page : tone.card,
      }}
    >
      {/* Behind what the card shows, so that VoiceOver finds the two buttons as well. */}
      <Pressable
        className="absolute inset-0"
        accessibilityRole="button"
        accessibilityLabel={`Continue card, ${[book.title, ...facts].join(", ")}`}
        onPress={timedPress(() => pushOnce(router, bookHref(tab, book.uuid)))}
      />
      {/* Very large words are higher than the cover. It stands in their middle then. */}
      <View pointerEvents="none" className="justify-center">
        <BookCover book={book} width={cover} />
      </View>
      <View
        pointerEvents="box-none"
        className="min-w-0 flex-1 justify-between gap-2"
        style={{ minHeight: inner }}
      >
        <View
          pointerEvents="none"
          className="gap-0.5"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text
            variant="heading"
            style={{ color: tone.ink }}
            numberOfLines={2}
            maxFontSizeMultiplier={1.6}
          >
            {book.title}
          </Text>
          {facts.map((fact) => (
            <Text
              key={fact}
              variant="caption"
              style={{ color: tone.quiet, fontVariant: ["tabular-nums"] }}
              numberOfLines={1}
              maxFontSizeMultiplier={1.6}
            >
              {fact}
            </Text>
          ))}
        </View>
        <View
          pointerEvents="box-none"
          className="flex-row items-center"
          style={{ gap: CARD.between }}
        >
          <View style={{ width: pill }}>
            <MainPill
              wide
              label={now.way === "listen" ? "Resume" : "Read"}
              symbol={now.way === "listen" ? PLAY : READ}
              accessibilityLabel={
                now.way === "listen"
                  ? `Resume ${book.title}`
                  : `Continue reading ${book.title}`
              }
              onPress={press(now)}
            />
          </View>
          {other ? (
            <RoundButton
              symbol={other.way === "listen" ? LISTEN : READ}
              accessibilityLabel={
                other.way === "listen"
                  ? `Listen to ${book.title} from here`
                  : `Open the text of ${book.title}`
              }
              onPress={press(other)}
            />
          ) : null}
        </View>
      </View>
    </View>
  )
}
