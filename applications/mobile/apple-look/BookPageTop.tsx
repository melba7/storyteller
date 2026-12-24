// LOFI-FORK: the cover, title and people at the top of a book's page (see FORK.md).
import { Link } from "expo-router"
import { AudioLines } from "lucide-react-native"
import { Fragment } from "react"
import { View, useWindowDimensions } from "react-native"
import { useCSSVariable } from "uniwind"

import { BookThumbnailImage } from "@/components/BookThumbnail"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { SFIcon } from "@/podcasts/SFIcon"

import { coverTrim, hasReadaloudBadge, seriesLine } from "./bookPageActions"
import { bookPageCoverSize } from "./skeletonSizes"

const LINE = "text-muted-foreground text-center text-sm"

/** The names, each leading to that person's books. */
function People({
  people,
  pathname,
}: {
  people: BookWithRelations["authors"]
  pathname: "/author/[uuid]" | "/narrator/[uuid]"
}) {
  return people.map((person, index) => (
    <Fragment key={person.uuid}>
      {index > 0 ? ", " : ""}
      <Link
        href={{ pathname, params: { uuid: person.uuid } }}
        className="active:text-primary active:underline"
      >
        <Text className="text-primary text-sm font-semibold">
          {person.name}
        </Text>
      </Link>
    </Fragment>
  ))
}

export function BookPageTop({ book }: { book: BookWithRelations }) {
  const { height: windowHeight } = useWindowDimensions()
  const primary = useCSSVariable("--color-primary") as string
  const size = bookPageCoverSize(windowHeight)
  const trim = coverTrim(size, !book.ebook && !book.readaloud)
  const series = seriesLine(book.series)
  const { authors, narrators } = book

  return (
    <View className="items-center gap-1 self-stretch">
      {/* No overflow-hidden here: it would cut the cover's shadow. */}
      {/* The box reaches past the cover into what is above it, so it takes no touches. */}
      <View
        pointerEvents="none"
        style={{ marginTop: 8 - trim.top, marginBottom: -trim.bottom }}
      >
        {/* A book's tile zooms into this cover. */}
        <Link.AppleZoomTarget>
          <View collapsable={false}>
            <BookThumbnailImage
              book={book}
              height={size.height}
              width={size.width}
              showActions={false}
              onPage
            />
          </View>
        </Link.AppleZoomTarget>
      </View>
      <Text
        role="heading"
        className="self-stretch text-center text-2xl font-bold"
        // Uncapped, a long title took the whole first screen at the largest sizes.
        maxFontSizeMultiplier={1.5}
      >
        {book.title}
      </Text>
      {book.subtitle ? (
        <Text className="text-muted-foreground self-stretch text-center text-[15px]">
          {book.subtitle}
        </Text>
      ) : null}
      {series ? <Text className={`${LINE} self-stretch`}>{series}</Text> : null}
      {authors.length || narrators.length ? (
        <Text className={`${LINE} self-stretch`}>
          <People people={authors} pathname="/author/[uuid]" />
          {narrators.length ? (
            <>
              {authors.length ? " · read by " : "Read by "}
              <People people={narrators} pathname="/narrator/[uuid]" />
            </>
          ) : null}
        </Text>
      ) : null}
      {hasReadaloudBadge(book) ? (
        <View className="bg-primary/15 mt-2 max-w-full flex-row items-center gap-1.5 rounded-[14px] px-3 py-1.5">
          <SFIcon
            name="waveform"
            fallback={AudioLines}
            size={14}
            color={primary}
          />
          <Text
            className="text-primary shrink text-[13px] font-bold"
            numberOfLines={2}
            maxFontSizeMultiplier={1.5}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            Readaloud · words light up as it reads
          </Text>
        </View>
      ) : null}
    </View>
  )
}
