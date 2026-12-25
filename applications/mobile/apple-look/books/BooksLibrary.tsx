// LOFI-FORK: Books' Library (see docs/POLISH-DESIGN.md, FORK.md).
import * as DocumentPicker from "expo-document-picker"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { LibraryBig } from "lucide-react-native"
import { useMemo, useState } from "react"
import { View } from "react-native"

import { PageTitle } from "@/apple-look/PageTitle"
import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { LibraryHeading, LibraryLinks } from "@/podcasts/LibraryLinks"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { bookImported } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"

import { BooksGrid } from "./BooksGrid"
import { BOOK_SORTS, type BookSort, sortBooks } from "./bookSort"
import { useBookLinks } from "./useBookLinks"
import { useBooks } from "./useBooks"

/**
 * The Library tab in Books: links to every shelf, the collections, then all books. It is one page in
 * every position, because Mo wants the books to use the whole width.
 */
export function BooksLibrary() {
  // Kept for as long as the app runs. The page stays drawn in its tab.
  const [sort, setSort] = useState<BookSort>("title")
  return (
    <>
      <AllBooks sort={sort} />
      <StatusBar verticalBarBehaviorIOS="automatic" />
      <LibraryBar sort={sort} onSort={setSort} />
    </>
  )
}

/** The switch between the halves of the app, the links under it, and the collections. */
function Links() {
  const { shelves, collections } = useBookLinks()
  return (
    <View>
      <SectionSwitch current="books" />
      <View className="pt-3">
        <LibraryLinks links={shelves} />
      </View>
      {collections.length > 0 ? (
        <>
          <LibraryHeading title="Collections" />
          <LibraryLinks links={collections} />
        </>
      ) : null}
    </View>
  )
}

function AllBooks({ sort }: { sort: BookSort }) {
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
        <>
          <PageTitle account>Library</PageTitle>
          <Links />
          {some ? <LibraryHeading title="All Books" covers /> : null}
        </>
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
