// LOFI-FORK: the words of a book's page: title, people, text and facts (see
// docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { useFontScale } from "@/apple-look/useFontScale"
import { useShownProgress } from "@/apple-look/useShownProgress"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { SceneSoundsLine } from "@/lofi/SceneSounds"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BookText } from "./BookText"
import { Sign } from "./BookWords"
import { PageLinks } from "./PageLinks"
import { type PageLink, factsLine, peopleLinks } from "./bookPage"
import { type Format } from "./carryOn"
import { fitsOneLine } from "./pageLayout"

/** A line of names is 22 high. What a finger can touch goes this much further, where there is room. */
const REACH = 11

/** Title, subtitle, who wrote and read it, what it is about, and one quiet line of facts. */
export function BookWordsTop({
  book,
  available,
  lines,
}: {
  book: BookWithRelations
  /** What the library's server has, and what is on the phone. */
  available: readonly Format[]
  /** How many lines of the text stand there before "More". */
  lines: number
}) {
  const tone = useTone()
  return (
    <View>
      <Text
        variant="heading"
        style={{ color: tone.ink }}
        // Uncapped, a long title took the whole first screen at the largest sizes.
        maxFontSizeMultiplier={1.6}
      >
        {book.title}
      </Text>
      {book.subtitle ? (
        <Text variant="second" style={{ color: tone.quiet }}>
          {book.subtitle}
        </Text>
      ) : null}
      <People book={book} />
      {book.description ? (
        <View className="pt-3">
          <BookText
            key={book.uuid}
            description={book.description}
            lines={lines}
          />
        </View>
      ) : null}
      <Facts book={book} available={available} />
      <SceneSoundsLine book={book} />
    </View>
  )
}

const namesOf = (people: readonly PageLink[]) =>
  people.map(({ name }) => name).join(", ")

/**
 * "Mara Ellison · Read by Theo Grant" in one line, 2 under the title or the subtitle. Where that is
 * too long, who read it has a line of its own. Each name leads to its page, and more than one to a
 * menu with all of them.
 */
function People({ book }: { book: BookWithRelations }) {
  const { width } = usePageFrame()
  const fontScale = useFontScale()
  const { authors, narrators } = peopleLinks(book)
  const both = authors.length > 0 && narrators.length > 0
  const oneLine =
    both &&
    fitsOneLine(
      `${namesOf(authors)} · Read by ${namesOf(narrators)}`,
      width,
      fontScale,
    )
  const stacked = both && !oneLine
  // It reads as one run of text and is two, because a finger needs 44 for a name and a link inside a
  // text is only as high as its letters. So the dot and the spaces around it are letters too, of the
  // second one. The row may not wrap: a wrapped row counted the wider touch, and the names stood 11
  // too low, with the dot over them.
  return (
    <View className={oneLine ? "flex-row pt-0.5" : "pt-0.5"}>
      <Names
        people={authors}
        label="Open authors"
        lines={both ? 1 : 2}
        over={REACH}
        under={stacked ? 0 : REACH}
      />
      <Names
        people={narrators}
        label="Open narrators"
        by={oneLine ? " · Read by " : "Read by "}
        lines={both ? 1 : 2}
        over={stacked ? 0 : REACH}
        under={REACH}
      />
    </View>
  )
}

function Names({
  people,
  label,
  by = "",
  lines,
  over,
  under,
}: {
  people: PageLink[]
  label: string
  /** The quiet words before the names. */
  by?: string
  lines: number
  /** How far what a finger can touch goes over the line and under it. */
  over: number
  under: number
}) {
  const tone = useTone()
  return (
    <PageLinks
      links={people}
      label={label}
      style={{
        alignSelf: "flex-start",
        flexShrink: 1,
        paddingTop: over,
        marginTop: -over,
        paddingBottom: under,
        marginBottom: -under,
      }}
    >
      <Text
        variant="second"
        style={{ color: tone.quiet }}
        numberOfLines={lines}
      >
        {by}
        <Text variant="second" style={{ color: tone.ink }}>
          {namesOf(people)}
        </Text>
      </Text>
    </PageLinks>
  )
}

/**
 * "Readaloud · Downloaded · 8h 15m left". While something is fetched a small ring stands before it.
 */
function Facts({
  book,
  available,
}: {
  book: BookWithRelations
  available: readonly Format[]
}) {
  const tone = useTone()
  const progress = useShownProgress(book)
  const { words, part } = factsLine(book, available, progress)
  if (words.length === 0) return null
  return (
    <View className="flex-row items-center gap-1.5 pt-3">
      {part === undefined ? null : <Sign sign={{ ring: part }} tone={tone} />}
      <Text
        variant="caption"
        className="shrink"
        style={{ color: tone.facts, fontVariant: ["tabular-nums"] }}
      >
        {words.join(" · ")}
      </Text>
    </View>
  )
}
