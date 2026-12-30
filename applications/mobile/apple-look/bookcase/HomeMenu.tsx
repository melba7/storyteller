// LOFI-FORK: the "…" menu on Books' Home, which holds what the New, Library and Search tabs gave
// Books before Mo let them go (see docs/PLAN.md BS5, FORK.md).
import * as DocumentPicker from "expo-document-picker"
import { Stack } from "expo-router"

import { useBookLinks } from "@/apple-look/books/useBookLinks"
import { type BookWithRelations } from "@/database/books"
import { bookImported } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"

import { showBook } from "./bookcase"
import { changeBookcase, useSavedBookcase } from "./bookcaseStore"

/** Library's shelves that the bookcase does not stand for itself (Reading and Read are on it). */
const MENU_SHELVES: ReadonlySet<string> = new Set([
  "on-device",
  "next-up",
  "start-reading",
  "recently-added",
])

/**
 * The menu: add a book from Files, open a shelf or a collection, put back a book taken away. A hook
 * that gives the element, as the bar keeps only a `Stack.Toolbar.Menu` itself and drops a component
 * of ours that holds one.
 */
export function useHomeMenu(books: readonly BookWithRelations[]) {
  const dispatch = useAppDispatch()
  const { shelves, collections } = useBookLinks()
  const saved = useSavedBookcase()
  const away = books.filter(({ uuid }) => saved.hidden.includes(uuid))

  async function importBook() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ["application/epub+zip", "application/epub"],
      copyToCacheDirectory: true,
    })
    const url = picked.canceled ? undefined : picked.assets[0]?.uri
    if (url) dispatch(bookImported({ url, from: "home" }))
  }

  return (
    <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
      <Stack.Toolbar.MenuAction
        icon="doc.badge.plus"
        onPress={() => void importBook()}
      >
        Import Book
      </Stack.Toolbar.MenuAction>
      <Stack.Toolbar.Menu inline title="Shelves">
        {shelves
          .filter(({ id }) => MENU_SHELVES.has(id))
          .map(({ id, title, symbol, onPress }) => (
            <Stack.Toolbar.MenuAction
              key={id}
              icon={symbol.name}
              onPress={() => onPress?.()}
            >
              {title}
            </Stack.Toolbar.MenuAction>
          ))}
      </Stack.Toolbar.Menu>
      {collections.length > 0 ? (
        <Stack.Toolbar.Menu title="Collections" icon="rectangle.stack">
          {collections.map(({ id, title, onPress }) => (
            <Stack.Toolbar.MenuAction key={id} onPress={() => onPress?.()}>
              {title}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
      ) : null}
      {away.length > 0 ? (
        <Stack.Toolbar.Menu
          title="Put Back on the Shelves"
          icon="arrow.uturn.backward"
        >
          {away.map(({ uuid, title }) => (
            <Stack.Toolbar.MenuAction
              key={uuid}
              onPress={() => changeBookcase((it) => showBook(it, uuid))}
            >
              {title}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
      ) : null}
    </Stack.Toolbar.Menu>
  )
}
