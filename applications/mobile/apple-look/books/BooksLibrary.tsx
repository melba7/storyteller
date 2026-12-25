// LOFI-FORK: Books' Library (see docs/POLISH-DESIGN.md, FORK.md).
import * as DocumentPicker from "expo-document-picker"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { LibraryBig } from "lucide-react-native"
import { useMemo, useState } from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { Halves, useStandingFold } from "@/apple-look/Halves"
import { PageTitle } from "@/apple-look/PageTitle"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { SPACE } from "@/apple-look/look"
import { LibraryLinks } from "@/podcasts/LibraryLinks"
import { UNDER_BAR } from "@/podcasts/LibraryPane"
import { PaneScroll } from "@/podcasts/PaneScroll"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { usePageFrame } from "@/podcasts/usePageFrame"
import { bookImported } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"

import { BooksGrid } from "./BooksGrid"
import { BOOK_SORTS, type BookSort, sortBooks } from "./bookSort"
import { useBookLinks } from "./useBookLinks"
import { useBooks } from "./useBooks"

/**
 * The Library tab in Books: links to every shelf, then all books. On the open phone the links stand
 * in the left half and the books in the right one.
 */
export function BooksLibrary() {
  // Kept for as long as the app runs. The page stays drawn in its tab.
  const [sort, setSort] = useState<BookSort>("title")
  const ground = useCSSVariable("--color-background") as string
  return (
    <>
      <Halves
        left={
          <PaneScroll color={ground} barHeight={UNDER_BAR}>
            <PageTitle>Library</PageTitle>
            <Links />
          </PaneScroll>
        }
      >
        <AllBooks sort={sort} />
      </Halves>
      <StatusBar verticalBarBehaviorIOS="automatic" />
      <LibraryBar sort={sort} onSort={setSort} />
    </>
  )
}

/** The switch between the halves of the app and the links under it. */
function Links() {
  const { left, right } = usePageFrame()
  return (
    <View>
      <SectionSwitch current="books" />
      <View className="pt-3" style={{ paddingLeft: left, paddingRight: right }}>
        <LibraryLinks links={useBookLinks()} />
      </View>
    </View>
  )
}

function AllBooks({ sort }: { sort: BookSort }) {
  const { left, right } = usePageFrame()
  const beside = useStandingFold() !== null
  const { books, state } = useBooks()
  const sorted = useMemo(() => sortBooks(books, sort), [books, sort])
  const some = state === "reading" || books.length > 0
  return (
    <BooksGrid
      books={sorted}
      count={false}
      empty={{
        icon: LibraryBig,
        title: "No Books Yet",
        body: "Import one from your files with the menu above, or connect your Storyteller server in your account.",
      }}
      header={
        beside ? (
          <View style={{ paddingBottom: SPACE.underHeading }}>
            {some ? <PageTitle account>All Books</PageTitle> : null}
          </View>
        ) : (
          <>
            <PageTitle account>Library</PageTitle>
            <Links />
            {some ? (
              <View
                style={{
                  paddingLeft: left,
                  paddingRight: right,
                  paddingTop: SPACE.underCard,
                  paddingBottom: SPACE.underHeading,
                }}
              >
                <SectionHeader title="All Books" />
              </View>
            ) : null}
          </>
        )
      }
    />
  )
}

/** "Library", the account, and a menu with the order of all books and what adds one. */
function LibraryBar({
  sort,
  onSort,
}: {
  sort: BookSort
  onSort: (sort: BookSort) => void
}) {
  const dispatch = useAppDispatch()

  async function importBook() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ["application/epub+zip", "application/epub"],
      copyToCacheDirectory: true,
    })
    const url = picked.canceled ? undefined : picked.assets[0]?.uri
    if (url) dispatch(bookImported({ url, from: "home" }))
  }

  return (
    <ScreenBar
      large
      account
      title="Library"
      right={
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          <Stack.Toolbar.Menu inline title="Sort All Books By">
            {BOOK_SORTS.map(({ id, title }) => (
              <Stack.Toolbar.MenuAction
                key={id}
                isOn={id === sort}
                onPress={() => onSort(id)}
              >
                {title}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
          <Stack.Toolbar.MenuAction
            icon="doc.badge.plus"
            onPress={() => void importBook()}
          >
            Import Book
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      }
    />
  )
}
