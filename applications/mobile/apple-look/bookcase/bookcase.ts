// LOFI-FORK: the bookcase on Books' Home (see docs/PLAN.md BS1, FORK.md).
//
// Which shelf each book and ornament stands on, and in what order. The status shelves follow the
// books' statuses; Mo's own shelves and every order are kept on the phone (`bookcaseStore.ts`).

export type OrnamentKind = "plant" | "candle" | "globe" | "stack"

const ORNAMENT_KINDS: readonly OrnamentKind[] = [
  "plant",
  "candle",
  "globe",
  "stack",
]

export interface SavedBookcase {
  /** Mo's own shelves, under the status shelves, in this order. */
  own: { id: string; name: string }[]
  /** The own shelf a book stands on, by the book's id. A book that has none stands by its status. */
  places: Record<string, string>
  /** The order of each shelf, by its id: books' and ornaments' ids. */
  order: Record<string, string[]>
  ornaments: { id: string; kind: OrnamentKind; shelf: string }[]
  /** Books taken off the phone, by id: they stand on no shelf until they are put back. */
  hidden: string[]
}

/** What the bookcase needs of a book. */
export interface BookcaseBook {
  uuid: string
  createdAt: string
  status?: { name: string } | null | undefined
  position?: { timestamp: number } | null | undefined
}

export const STATUS_SHELVES = [
  { id: "reading", title: "Reading", status: "Reading" },
  { id: "to-read", title: "To Read", status: "To read" },
  { id: "read", title: "Read", status: "Read" },
] as const

/** Where a book without a status, or with one that has no shelf, stands. */
const OTHER_STATUS = "to-read"

export const EMPTY_BOOKCASE: SavedBookcase = {
  own: [],
  places: {},
  order: {},
  ornaments: [
    { id: "plant", kind: "plant", shelf: "reading" },
    { id: "globe", kind: "globe", shelf: "to-read" },
    { id: "candle", kind: "candle", shelf: "read" },
  ],
  hidden: [],
}

export type BookcaseItem<B> =
  | { id: string; type: "book"; book: B }
  | { id: string; type: "ornament"; kind: OrnamentKind }

export interface BookcaseShelf<B> {
  id: string
  title: string
  /** The status a book put here is given; none on Mo's own shelves. */
  status?: string
  items: BookcaseItem<B>[]
}

function statusShelf(name: string | undefined): string {
  return (
    STATUS_SHELVES.find((shelf) => shelf.status === name)?.id ?? OTHER_STATUS
  )
}

/** The order a shelf has before Mo changes it: the last read first, a new book to read first. */
function usualOrder(shelf: string) {
  return (a: BookcaseBook, b: BookcaseBook) =>
    shelf === "to-read"
      ? new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf()
      : (b.position?.timestamp ?? 0) - (a.position?.timestamp ?? 0)
}

/**
 * Every shelf with its books and ornaments. `chosen` holds statuses that were just set, by book,
 * which the library may not have yet.
 */
export function arrangeBookcase<B extends BookcaseBook>(
  books: readonly B[],
  saved: SavedBookcase,
  chosen: Readonly<Record<string, string>> = {},
): BookcaseShelf<B>[] {
  const own = new Set(saved.own.map(({ id }) => id))
  const shelves: BookcaseShelf<B>[] = [
    ...STATUS_SHELVES.map(({ id, title, status }) => ({
      id,
      title,
      status,
      items: [],
    })),
    ...saved.own.map(({ id, name }) => ({ id, title: name, items: [] })),
  ]
  const members = new Map<string, B[]>(shelves.map(({ id }) => [id, []]))
  const hidden = new Set(saved.hidden)
  for (const book of books) {
    if (hidden.has(book.uuid)) continue
    const place = saved.places[book.uuid]
    const shelf =
      place && own.has(place)
        ? place
        : statusShelf(chosen[book.uuid] ?? book.status?.name)
    members.get(shelf)?.push(book)
  }
  for (const shelf of shelves) {
    const here = new Map<string, BookcaseItem<B>>()
    for (const book of (members.get(shelf.id) ?? []).sort(
      usualOrder(shelf.id),
    )) {
      here.set(book.uuid, { id: book.uuid, type: "book", book })
    }
    for (const { id, kind, shelf: on } of saved.ornaments) {
      if (on === shelf.id) here.set(id, { id, type: "ornament", kind })
    }
    const kept = (saved.order[shelf.id] ?? []).filter((id) => here.has(id))
    const keptSet = new Set(kept)
    // An ornament that has no place in the order yet stands first; a book after the kept ones.
    const ornaments = [...here.values()].filter(
      (item) => item.type === "ornament" && !keptSet.has(item.id),
    )
    const rest = [...here.values()].filter(
      (item) => item.type === "book" && !keptSet.has(item.id),
    )
    shelf.items = [
      ...ornaments,
      ...kept.map((id) => here.get(id) as BookcaseItem<B>),
      ...rest,
    ]
  }
  return shelves
}

/**
 * Puts a book or an ornament at `index` of a shelf, counted without it. A book that goes to a
 * status shelf it did not stand on is given that status (`status`), which the caller sets.
 */
export function moveOnBookcase<B extends BookcaseBook>(
  saved: SavedBookcase,
  books: readonly B[],
  id: string,
  to: string,
  index: number,
  chosen: Readonly<Record<string, string>> = {},
): { saved: SavedBookcase; status?: { book: string; name: string } } {
  const shelves = arrangeBookcase(books, saved, chosen)
  const from = shelves.find((shelf) =>
    shelf.items.some((item) => item.id === id),
  )
  const target = shelves.find((shelf) => shelf.id === to)
  if (!from || !target) return { saved }
  const item = from.items.find((it) => it.id === id) as BookcaseItem<B>
  const order = { ...saved.order }
  // Both shelves keep the order they show, so that what is drawn stays where it is.
  order[from.id] = from.items.map((it) => it.id).filter((it) => it !== id)
  const rest = target.items.map((it) => it.id).filter((it) => it !== id)
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, id)
  order[to] = rest
  if (item.type === "ornament") {
    const ornaments = saved.ornaments.map((o) =>
      o.id === id ? { ...o, shelf: to } : o,
    )
    return { saved: { ...saved, order, ornaments } }
  }
  const places = { ...saved.places }
  if (target.status === undefined) {
    places[id] = to
    return { saved: { ...saved, order, places } }
  }
  delete places[id]
  const now = chosen[id] ?? item.book.status?.name
  const next = { ...saved, order, places }
  // Within its own shelf a book keeps its status, also one that has no shelf of its own.
  return from.id === to || now === target.status
    ? { saved: next }
    : { saved: next, status: { book: id, name: target.status } }
}

/**
 * While a search shows only some books, where a drop at `index` among the shown items of a shelf
 * falls among all its items: in front of the shown item it was dropped before, or after the last
 * shown one. So the books the search hides keep their places. Both lists are counted without `id`.
 */
export function placeAmongAll(
  shown: readonly string[],
  all: readonly string[],
  id: string,
  index: number,
): number {
  const seen = shown.filter((it) => it !== id)
  const every = all.filter((it) => it !== id)
  const before = seen[index]
  if (before !== undefined) return every.indexOf(before)
  const last = seen.at(-1)
  return last === undefined ? every.length : every.indexOf(last) + 1
}

export function addShelf(
  saved: SavedBookcase,
  name: string,
  id: string,
): SavedBookcase {
  return {
    ...saved,
    own: [...saved.own, { id, name: name.trim() || "New Shelf" }],
  }
}

export function renameShelf(
  saved: SavedBookcase,
  id: string,
  name: string,
): SavedBookcase {
  const trimmed = name.trim()
  if (!trimmed) return saved
  return {
    ...saved,
    own: saved.own.map((s) => (s.id === id ? { ...s, name: trimmed } : s)),
  }
}

/** The books of a removed shelf stand by their status again; its ornaments go to the first shelf. */
export function removeShelf(saved: SavedBookcase, id: string): SavedBookcase {
  const places = Object.fromEntries(
    Object.entries(saved.places).filter(([, shelf]) => shelf !== id),
  )
  const order = { ...saved.order }
  delete order[id]
  return {
    ...saved,
    own: saved.own.filter((s) => s.id !== id),
    places,
    order,
    ornaments: saved.ornaments.map((o) =>
      o.shelf === id ? { ...o, shelf: STATUS_SHELVES[0].id } : o,
    ),
  }
}

/** Takes a book off the shelves, where it was in its shelf's order too. */
export function hideBook(saved: SavedBookcase, id: string): SavedBookcase {
  if (saved.hidden.includes(id)) return saved
  return { ...saved, hidden: [...saved.hidden, id] }
}

/** Puts a book that was taken off back on the shelf of its status (or Mo's own). */
export function showBook(saved: SavedBookcase, id: string): SavedBookcase {
  if (!saved.hidden.includes(id)) return saved
  return { ...saved, hidden: saved.hidden.filter((it) => it !== id) }
}

/** An ornament that is thrown away. */
export function removeOrnament(
  saved: SavedBookcase,
  id: string,
): SavedBookcase {
  return { ...saved, ornaments: saved.ornaments.filter((o) => o.id !== id) }
}

const isText = (value: unknown): value is string => typeof value === "string"
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** What was kept, with anything broken or of the wrong kind left out. */
export function readBookcase(raw: string | null): SavedBookcase {
  if (raw === null) return EMPTY_BOOKCASE
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return EMPTY_BOOKCASE
  }
  if (!isObject(data)) return EMPTY_BOOKCASE
  const own = (Array.isArray(data["own"]) ? data["own"] : [])
    .filter(
      (s): s is { id: string; name: string } =>
        isObject(s) && isText(s["id"]) && isText(s["name"]),
    )
    .map(({ id, name }) => ({ id, name }))
    // An id twice, or one of a status shelf, would make two shelves into one.
    .filter(
      ({ id }, at, all) =>
        all.findIndex((s) => s.id === id) === at &&
        !STATUS_SHELVES.some((shelf) => shelf.id === id),
    )
  const places = Object.fromEntries(
    Object.entries(isObject(data["places"]) ? data["places"] : {}).filter(
      (entry): entry is [string, string] => isText(entry[1]),
    ),
  )
  const order = Object.fromEntries(
    Object.entries(isObject(data["order"]) ? data["order"] : {})
      .filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
      .map(([shelf, ids]) => [shelf, ids.filter(isText)]),
  )
  const ornaments = (Array.isArray(data["ornaments"]) ? data["ornaments"] : [])
    .filter(
      (o): o is SavedBookcase["ornaments"][number] =>
        isObject(o) &&
        isText(o["id"]) &&
        isText(o["shelf"]) &&
        ORNAMENT_KINDS.includes(o["kind"] as OrnamentKind),
    )
    .map(({ id, kind, shelf }) => ({ id, kind, shelf }))
  const hidden = (Array.isArray(data["hidden"]) ? data["hidden"] : []).filter(
    isText,
  )
  return { own, places, order, ornaments, hidden }
}
