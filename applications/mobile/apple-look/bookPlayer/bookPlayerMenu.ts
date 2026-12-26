// LOFI-FORK: what stands in the "…" menu of the Books player (see FORK.md).
//
// Pure, so that it can be tested without the app. What is used often has a button in the player.
// The menu holds the rest, in the order in which it is asked for.
import { type MenuAction } from "@/components/ui/menu.types"

export interface BookMenuFacts {
  /** The names of those who read the book aloud. */
  narrators: readonly string[]
  authors: readonly { uuid: string; name: string }[]
  /** The book has text: it can be searched and has highlights. */
  hasText: boolean
  /** A bookmark stands at the present place. */
  marked: boolean
}

/** The pages of the book's own sheet. */
export type BookSheetPage = "bookmarks" | "highlights" | "search" | "previously"

export interface BookMenuDoes {
  bookmark: () => void
  open: (page: BookSheetPage) => void
  goToBook: () => void
  goToAuthor: (uuid: string) => void
}

export function bookPlayerMenu(
  { narrators, authors, hasText, marked }: BookMenuFacts,
  does: BookMenuDoes,
): MenuAction[] {
  const page = (
    id: BookSheetPage,
    title: string,
    image: MenuAction["image"],
  ): MenuAction => ({
    id,
    title,
    ...(image ? { image } : {}),
    onPress: () => does.open(id),
  })
  const author = ({ uuid, name }: { uuid: string; name: string }) => ({
    id: `author-${uuid}`,
    title: name,
    onPress: () => does.goToAuthor(uuid),
  })
  const [first, second] = authors

  return [
    {
      id: "marks",
      // The one line of the player that is not a button: who is heard.
      title: narrators.length > 0 ? `Read by ${narrators.join(", ")}` : "",
      displayInline: true,
      subactions: [
        {
          id: "bookmark",
          title: marked ? "Remove Bookmark" : "Add Bookmark",
          image: marked ? "bookmark.slash" : "bookmark",
          onPress: does.bookmark,
        },
        page("bookmarks", "Bookmarks", "list.bullet"),
        ...(hasText ? [page("highlights", "Highlights", "highlighter")] : []),
      ],
    },
    ...(hasText
      ? [
          {
            id: "text",
            title: "",
            displayInline: true,
            subactions: [
              page("search", "Search in Book", "magnifyingglass"),
              page("previously", "Previously", "clock.arrow.circlepath"),
            ],
          },
        ]
      : []),
    {
      id: "places",
      title: "",
      displayInline: true,
      subactions: [
        {
          id: "book",
          title: "Go to Book",
          image: "book.closed",
          onPress: does.goToBook,
        },
        ...(first && second
          ? [
              {
                id: "authors",
                title: "Go to Author",
                image: "person" as const,
                subactions: authors.map(author),
              },
            ]
          : first
            ? [
                {
                  ...author(first),
                  title: "Go to Author",
                  image: "person" as const,
                },
              ]
            : []),
      ],
    },
  ]
}
