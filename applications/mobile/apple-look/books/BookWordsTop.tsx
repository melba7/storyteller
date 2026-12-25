// LOFI-FORK: the words of a book's page: title, people, text and facts (see
// docs/POLISH-DESIGN.md, FORK.md).
import { View, useWindowDimensions } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BookText } from "./BookText"
import { Sign } from "./BookWords"
import { PageLinks } from "./PageLinks"
import {
  type PageLink,
  factsLine,
  peopleInOneLine,
  peopleLinks,
} from "./bookPage"
import { type Format } from "./carryOn"

/** A line of names is 22 high. What a finger can touch goes this much further, up and down. */
const REACH = 11
/** The text of the app grows no further than this (components/ui/text.tsx). */
const MOST_SCALE = 2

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
    </View>
  )
}

const namesOf = (people: readonly PageLink[]) =>
  people.map(({ name }) => name).join(", ")

/**
 * "Mara Ellison · Read by Theo Grant" in one line. Where that is too long, who read it has a line
 * of its own. Each name leads to its page, and more than one to a menu with all of them.
 */
function People({ book }: { book: BookWithRelations }) {
  const tone = useTone()
  const { width } = usePageFrame()
  const { fontScale } = useWindowDimensions()
  const { authors, narrators } = peopleLinks(book)
  const both = authors.length > 0 && narrators.length > 0
  const oneLine =
    both &&
    peopleInOneLine(
      `${namesOf(authors)} · Read by ${namesOf(narrators)}`,
      width,
      Math.min(MOST_SCALE, fontScale),
    )
  return (
    <View className={oneLine ? "flex-row flex-wrap gap-x-[5px] pt-1" : "pt-1"}>
      <Names people={authors} label="Open authors" lines={both ? 1 : 2} />
      {oneLine ? (
        <Text variant="second" style={{ color: tone.quiet }} aria-hidden>
          ·
        </Text>
      ) : null}
      <Names
        people={narrators}
        label="Open narrators"
        by="Read by "
        lines={both ? 1 : 2}
      />
    </View>
  )
}

function Names({
  people,
  label,
  by = "",
  lines,
}: {
  people: PageLink[]
  label: string
  /** The quiet words before the names. */
  by?: string
  lines: number
}) {
  const tone = useTone()
  return (
    <PageLinks
      links={people}
      label={label}
      style={{
        alignSelf: "flex-start",
        paddingVertical: REACH,
        marginVertical: -REACH,
      }}
    >
      <Text
        variant="second"
        style={{ color: tone.quiet }}
        numberOfLines={lines}
      >
        {by}
        <Text variant="second" style={{ color: tone.accent }}>
          {namesOf(people)}
        </Text>
      </Text>
    </PageLinks>
  )
}

/** "Readaloud · On Phone · Reading". While something is fetched a small ring stands before it. */
function Facts({
  book,
  available,
}: {
  book: BookWithRelations
  available: readonly Format[]
}) {
  const tone = useTone()
  const { words, part } = factsLine(book, available)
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
