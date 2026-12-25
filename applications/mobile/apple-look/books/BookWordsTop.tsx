// LOFI-FORK: the title and the people on a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { AudioLines } from "lucide-react-native"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { SFIcon } from "@/podcasts/SFIcon"

import { PageLinks } from "./PageLinks"
import { type PageLink, factsLine, peopleLinks } from "./bookPage"
import { isReadaloud } from "./carryOn"

/** A line of names is 22 high. What a finger can touch goes this much further, up and down. */
const REACH = 11

/** Title, subtitle, who wrote it, who reads it, and one line of facts. */
export function BookWordsTop({ book }: { book: BookWithRelations }) {
  const tone = useTone()
  const { authors, narrators } = peopleLinks(book)
  const facts = factsLine(book)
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
      <View className="pt-1">
        <People people={authors} label="Open authors" />
        <People people={narrators} label="Open narrators" by="Read by " />
      </View>
      {facts.length ? (
        <View className="flex-row items-center gap-1.5 pt-1">
          {isReadaloud(book) ? (
            <SFIcon
              name="waveform"
              fallback={AudioLines}
              size={13}
              color={tone.facts}
            />
          ) : null}
          <Text
            variant="caption"
            className="shrink"
            style={{ color: tone.facts }}
          >
            {facts.join(" · ")}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

function People({
  people,
  label,
  by = "",
}: {
  people: PageLink[]
  label: string
  /** The quiet words before the names. */
  by?: string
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
      <Text variant="second" style={{ color: tone.quiet }} numberOfLines={2}>
        {by}
        <Text variant="second" style={{ color: tone.accent }}>
          {people.map(({ name }) => name).join(", ")}
        </Text>
      </Text>
    </PageLinks>
  )
}
