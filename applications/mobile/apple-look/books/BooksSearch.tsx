// LOFI-FORK: Books' half of Search (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import {
  GalleryVerticalEnd,
  LibraryBig,
  MicVocal,
  Search,
  SearchX,
  Tag,
  User,
} from "lucide-react-native"
import { useMemo } from "react"
import { FlatList, StyleSheet, View } from "react-native"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { type BookGroup, bookGroupHref } from "@/apple-look/bookRoutes"
import { SPACE } from "@/apple-look/look"
import { useKeyboardAhead } from "@/apple-look/useKeyboardAhead"
import { useFromTop, useSearchWords } from "@/apple-look/useSearchWords"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { pushOnce } from "@/modules/podcasts/routes"
import { EmptyState } from "@/podcasts/EmptyState"
import { type LibraryLink, LibraryRow } from "@/podcasts/LibraryRow"
import { InTheRoom, useFreeHeight } from "@/podcasts/ListState"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BookRow } from "./BookRow"
import { TagTiles } from "./TagTiles"
import { type FoundGroup, searchLibrary } from "./bookSearch"
import { tagTiles } from "./tagTiles"
import { useBookTab } from "./useBookTab"
import { useBooks } from "./useBooks"

/** A cover is as high as a show's among Podcasts' results. */
const COVER = 45
const AROUND = 11

const GROUPS: Record<
  BookGroup,
  { title: string; symbol: LibraryLink["symbol"] }
> = {
  author: { title: "Authors", symbol: { name: "person", fallback: User } },
  narrator: {
    title: "Narrators",
    symbol: { name: "waveform", fallback: MicVocal },
  },
  series: {
    title: "Series",
    symbol: { name: "books.vertical", fallback: LibraryBig },
  },
  collection: {
    title: "Collections",
    symbol: { name: "rectangle.stack", fallback: GalleryVerticalEnd },
  },
  tag: { title: "Tags", symbol: { name: "tag", fallback: Tag } },
}

type Item =
  | { kind: "heading"; key: string; title: string; first: boolean }
  | { kind: "book"; key: string; book: BookWithRelations; last: boolean }
  | { kind: "group"; key: string; found: FoundGroup; last: boolean }

function bookItems(books: BookWithRelations[]): Item[] {
  return books.length === 0
    ? []
    : [
        { kind: "heading", key: "books", title: "Books", first: true },
        ...books.map((book, index) => ({
          kind: "book" as const,
          key: book.uuid,
          book,
          last: index === books.length - 1,
        })),
      ]
}

function groupItems(groups: FoundGroup[], first: boolean): Item[] {
  return groups.flatMap((found, index): Item[] => {
    const starts = groups[index - 1]?.group !== found.group
    return [
      ...(starts
        ? [
            {
              kind: "heading" as const,
              key: found.group,
              title: GROUPS[found.group].title,
              first: first && index === 0,
            },
          ]
        : []),
      {
        kind: "group",
        key: `${found.group}:${found.uuid}`,
        found,
        last: groups[index + 1]?.group !== found.group,
      },
    ]
  })
}

/**
 * The Search tab in Books, with iOS's own field as in Podcasts: the switch and the library's tags
 * while nothing is typed, then the books that fit and the authors, series and tags that do. On the
 * open phone the books stand in the left half.
 */
export function BooksSearch() {
  useKeyboardAhead()
  const list = useFromTop()
  const left = useFromTop()
  const { term, search } = useSearchWords("books", [list, left])
  const typed = term.trim() !== ""
  const beside = useStandingFold() !== null
  const { books } = useBooks()
  const { books: found, groups } = useMemo(
    () => searchLibrary(books, term),
    [books, term],
  )
  const nothing = found.length === 0 && groups.length === 0
  const tags = useMemo(() => tagTiles(books), [books])
  const room = useFreeHeight()
  // With only one kind of answer the page stays whole.
  const halves = beside && found.length > 0 && groups.length > 0
  const items = halves
    ? groupItems(groups, true)
    : [...bookItems(found), ...groupItems(groups, found.length === 0)]
  return (
    <>
      <Halves
        left={
          halves ? (
            <FlatList
              key={left.round}
              className="bg-background flex-1"
              data={bookItems(found)}
              keyExtractor={({ key }) => key}
              renderItem={({ item }) => <Row item={item} />}
              initialNumToRender={8}
              windowSize={7}
              contentInsetAdjustmentBehavior="automatic"
              contentContainerStyle={{ paddingBottom: SPACE.shelves }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              {...left.drags}
            />
          ) : null
        }
      >
        <FlatList
          key={list.round}
          className="bg-background flex-1"
          data={typed ? items : []}
          keyExtractor={({ key }) => key}
          renderItem={({ item }) => <Row item={item} />}
          initialNumToRender={8}
          windowSize={7}
          contentInsetAdjustmentBehavior="automatic"
          // What it says stands in the middle of what the bars and the mini player leave.
          contentContainerStyle={{
            minHeight: room,
            paddingBottom:
              (typed ? items.length : tags.length) > 0 ? SPACE.shelves : 0,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          {...list.drags}
          ListHeaderComponent={
            typed ? undefined : (
              <View>
                <PageTitle search>Search</PageTitle>
                <SectionSwitch current="books" />
                {tags.length > 0 ? (
                  <View style={{ paddingTop: SPACE.gridRows }}>
                    <TagTiles tags={tags} />
                  </View>
                ) : null}
              </View>
            )
          }
          ListEmptyComponent={
            typed ? (
              nothing ? (
                <InTheRoom>
                  <EmptyState
                    icon={SearchX}
                    title="No Books Found"
                    body="Try other or fewer words."
                  />
                </InTheRoom>
              ) : undefined
            ) : tags.length > 0 ? undefined : (
              <InTheRoom>
                <EmptyState
                  icon={Search}
                  title="Search Your Books"
                  body="Find them by title, author, narrator, series or tag."
                />
              </InTheRoom>
            )
          }
        />
      </Halves>
      <StatusBar verticalBarBehaviorIOS="automatic" />
      {/* No account button here, as in Podcasts' Search: an open search shows it twice. */}
      <ScreenBar large search title="Search" />
      <Stack.SearchBar
        // Short enough for the field in the open phone's bar, so it says the same in every window.
        placeholder="Search Books"
        autoCapitalize="none"
        hideWhenScrolling={false}
        onChangeText={(event) => search(event.nativeEvent.text)}
        onCancelButtonPress={() => search("")}
      />
    </>
  )
}

function Row({ item }: { item: Item }) {
  const { left, right, width } = usePageFrame()
  const tab = useBookTab()
  return (
    <View style={{ paddingLeft: left, paddingRight: right }}>
      {item.kind === "heading" ? (
        <Text
          variant="pill"
          className="text-muted-foreground"
          style={{ paddingTop: item.first ? 14 : 24, paddingBottom: 2 }}
          accessibilityRole="header"
        >
          {item.title}
        </Text>
      ) : item.kind === "book" ? (
        <View style={{ paddingVertical: AROUND }}>
          <BookRow
            result
            book={item.book}
            width={width}
            cover={COVER}
            tab={tab}
          />
          {item.last ? null : <Line />}
        </View>
      ) : (
        <GroupRow found={item.found} last={item.last} />
      )}
    </View>
  )
}

function Line() {
  return (
    <View
      pointerEvents="none"
      className="bg-border absolute right-0 bottom-0 left-0"
      style={{ height: StyleSheet.hairlineWidth }}
    />
  )
}

function GroupRow({ found, last }: { found: FoundGroup; last: boolean }) {
  const router = useRouter()
  const tab = useBookTab()
  const { group, uuid, name, count } = found
  return (
    <LibraryRow
      symbol={GROUPS[group].symbol}
      title={name}
      count={count}
      label={`Open ${group} ${name}`}
      line={!last}
      onPress={() => pushOnce(router, bookGroupHref(tab, group, uuid))}
    />
  )
}
