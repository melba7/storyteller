// LOFI-FORK: the bar of a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Stack } from "expo-router"
import { type SFSymbol } from "sf-symbols-typescript"

import { type BookWithRelations } from "@/database/books"
import { ScreenBar } from "@/podcasts/ScreenBar"
import { useListStatusesQuery } from "@/store/localApi"

import { type Does, pageMenu } from "./bookMenu"
import { type Format } from "./carryOn"

/**
 * Back, and the "…" menu with how the book stands with Mo and what is on the phone. The toolbar
 * finds the menu by its type, so it is written here and not a component of its own.
 */
export function BookBar({
  book,
  available,
  act,
}: {
  book: BookWithRelations
  /** What the library's server has, and what is on the phone. */
  available: readonly Format[]
  act: (does: Does) => void
}) {
  const { data: statuses = [] } = useListStatusesQuery()
  const sections = pageMenu(book, { statuses, available })
  return (
    <ScreenBar
      title={book.title}
      titleHidden
      right={
        sections.length > 0 ? (
          <Stack.Toolbar.Menu
            icon="ellipsis"
            accessibilityLabel="More for this book"
          >
            {sections.map((section) => (
              <Stack.Toolbar.Menu
                key={section.title}
                inline
                title={section.title}
              >
                {section.entries.map((entry) => (
                  <Stack.Toolbar.MenuAction
                    key={entry.id}
                    {...(entry.icon ? { icon: entry.icon as SFSymbol } : {})}
                    isOn={entry.on === true}
                    destructive={entry.destructive === true}
                    disabled={entry.disabled === true}
                    onPress={() => {
                      if (entry.does) act(entry.does)
                    }}
                  >
                    {entry.title}
                  </Stack.Toolbar.MenuAction>
                ))}
              </Stack.Toolbar.Menu>
            ))}
          </Stack.Toolbar.Menu>
        ) : undefined
      }
    />
  )
}
