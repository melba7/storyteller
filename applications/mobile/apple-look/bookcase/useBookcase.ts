// LOFI-FORK: the bookcase's shelves, and what putting something down or throwing it away does (see
// docs/PLAN.md BS3, BS6, FORK.md).
import { Library } from "lucide-react-native"
import { useEffect, useMemo, useState } from "react"

import { showToast } from "@/apple-look/Toast"
import { type BookWithRelations } from "@/database/books"
import { useAppDispatch } from "@/store/appState"
import { localApi, useListStatusesQuery } from "@/store/localApi"
import { type UUID } from "@/uuid"

import {
  type BookcaseShelf,
  arrangeBookcase,
  moveOnBookcase,
  placeAmongAll,
  removeOrnament,
  showBook,
} from "./bookcase"
import { changeBookcase, useSavedBookcase } from "./bookcaseStore"
import { shelvesFoundFirst } from "./searchedShelves"
import { useDeleteBook } from "./useDeleteBook"

type Shelf = BookcaseShelf<BookWithRelations>

const standsOn = (shelves: readonly Shelf[], id: string) =>
  shelves.find(({ items }) => items.some((item) => item.id === id))
const placeOf = ({ items }: Shelf, id: string) =>
  items.findIndex((item) => item.id === id)

const without = (chosen: Record<string, string>, id: string) =>
  Object.fromEntries(Object.entries(chosen).filter(([it]) => it !== id))

/**
 * `books` are the ones shown: all of them, or those a search found. `all` keeps the places of the
 * books that a search hides.
 */
export function useBookcase(
  books: BookWithRelations[],
  all: BookWithRelations[],
) {
  const dispatch = useAppDispatch()
  const { data: statuses } = useListStatusesQuery()
  const kept = useSavedBookcase()
  const deleteBook = useDeleteBook()
  const searching = books !== all
  // A search also finds a book that was taken off the phone, where it stood.
  const saved = useMemo(
    () => (searching ? { ...kept, hidden: [] } : kept),
    [kept, searching],
  )

  // Statuses chosen here that the library may not have yet, by book.
  const [chosen, setChosen] = useState<Record<string, string>>({})
  useEffect(() => {
    setChosen((now) => {
      const waiting = Object.entries(now).filter(
        ([uuid, name]) =>
          all.find((b) => b.uuid === uuid)?.status?.name !== name,
      )
      return waiting.length === Object.keys(now).length
        ? now
        : Object.fromEntries(waiting)
    })
  }, [all])

  const allShelves = useMemo(
    () => arrangeBookcase(all, saved, chosen),
    [all, saved, chosen],
  )
  const shelves = useMemo(
    () =>
      searching
        ? shelvesFoundFirst(arrangeBookcase(books, saved, chosen))
        : allShelves,
    [allShelves, books, chosen, saved, searching],
  )

  /** Puts something before the `index`th thing of a shelf as it is shown, itself not counted. */
  function move(id: string, to: string, index: number) {
    const target = shelves.find((shelf) => shelf.id === to)
    const shown = standsOn(shelves, id)
    const from = standsOn(allShelves, id)
    if (!target || !shown || !from) return
    // Put down where it was. Nothing is kept, so that the shelf goes on putting itself in order.
    if (shown === target && placeOf(shown, id) === index) return
    const ids = (shelf: Shelf | undefined) =>
      shelf?.items.map((item) => item.id) ?? []
    const place = placeAmongAll(
      ids(target),
      ids(allShelves.find((shelf) => shelf.id === to)),
      id,
      index,
    )
    const { saved: next, status } = moveOnBookcase(
      saved,
      all,
      id,
      to,
      place,
      chosen,
    )
    const statusUuid = status
      ? statuses?.find((s) => s.name === status.name)?.uuid
      : undefined
    // Without the library's statuses the book could not stay where it is put.
    if (status && !statusUuid) return
    const book = all.find((b) => b.uuid === id)
    // Whoever puts a book on a shelf wants it there again.
    const { hidden } = showBook(kept, id)
    changeBookcase(() => ({ ...next, hidden }))
    if (!status || !statusUuid || !book) return
    const old = book.status
    const send = (uuid: UUID, name: string) => {
      setChosen((now) => ({ ...now, [id]: name }))
      dispatch(
        localApi.endpoints.updateStatus.initiate(
          { bookUuid: book.uuid, statusUuid: uuid },
          { track: false },
        ),
      )
        .unwrap()
        .catch(() => {
          setChosen((now) => without(now, id))
          showToast({ text: "Couldn't change the status" })
        })
    }
    send(statusUuid, status.name)
    const fromIndex = placeOf(from, id)
    showToast({
      text: `Moved to ${target.title}`,
      symbol: { name: "books.vertical", fallback: Library },
      // A book that had no status can't be given none again.
      ...(old
        ? {
            undo: () => {
              changeBookcase(
                (now) =>
                  moveOnBookcase(now, all, id, from.id, fromIndex, {
                    [id]: status.name,
                  }).saved,
              )
              send(old.uuid, old.name)
            },
          }
        : {}),
    })
  }

  /** Over the bin a book is asked about, and an ornament simply goes. */
  function throwAway(id: string) {
    const book = all.find((b) => b.uuid === id)
    if (book) {
      deleteBook(book)
      return
    }
    const ornament = kept.ornaments.find((it) => it.id === id)
    if (!ornament) return
    changeBookcase((now) => removeOrnament(now, id))
    showToast({
      text: "Ornament Removed",
      undo: () =>
        changeBookcase((now) => ({
          ...now,
          ornaments: [...removeOrnament(now, id).ornaments, ornament],
        })),
    })
  }

  return { shelves, move, throwAway }
}
