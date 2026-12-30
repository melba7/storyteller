// LOFI-FORK: Books' Home as a bookcase: a shelf for each status and Mo's own, where holding a book
// picks it up and puts it anywhere (see docs/PLAN.md BS2 to BS4, FORK.md).
import * as Haptics from "expo-haptics"
import { useRouter } from "expo-router"
import { Library } from "lucide-react-native"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Alert,
  type HostInstance,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native"
import Animated, {
  type AnimatedRef,
  type SharedValue,
  scrollTo,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

import { showToast } from "@/apple-look/Toast"
import { bookHref } from "@/apple-look/bookRoutes"
import { coverHeight } from "@/apple-look/books/bookSizes"
import { useBookTab } from "@/apple-look/books/useBookTab"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { pushOnce } from "@/modules/podcasts/routes"
import { usePageFrame } from "@/podcasts/usePageFrame"
import { useAppDispatch } from "@/store/appState"
import { localApi, useListStatusesQuery } from "@/store/localApi"
import { type UUID } from "@/uuid"

import { BookcaseShelf, type ShownItem } from "./BookcaseShelf"
import { type DragHandlers } from "./DragItem"
import { Ornament, StandingBook } from "./Standing"
import { overBin } from "./binPlace"
import {
  addShelf,
  arrangeBookcase,
  moveOnBookcase,
  placeAmongAll,
  removeOrnament,
  removeShelf,
  renameShelf,
} from "./bookcase"
import { changeBookcase, useSavedBookcase } from "./bookcaseStore"
import {
  dropIndex,
  itemWidth,
  placeOnRows,
  rowCount,
  shelfSizes,
} from "./shelfRows"
import { useDeleteBook } from "./useDeleteBook"

/** A finger this close to the top or bottom of the window scrolls the page, up to this fast. */
const EDGE = 110
const FASTEST = 14
/** A finger a little over a shelf's heading still means that shelf. */
const OVER_HEADING = 44
/** The tab bar and the mini player lie over the page's end. */
const UNDER_BARS = 120

export interface BookcaseScroll {
  ref: AnimatedRef<Animated.ScrollView>
  offset: SharedValue<number>
  /** How high the page's content is, and the window it scrolls in. */
  contentHeight: SharedValue<number>
  viewHeight: SharedValue<number>
}

export function Bookcase({
  books,
  all,
  scroll,
  onDragging,
  onOverBin,
}: {
  /** The books shown: all of them, or those a search found. */
  books: BookWithRelations[]
  /** All books, so that a move during a search keeps the places of the books it hides. */
  all: BookWithRelations[]
  scroll: BookcaseScroll
  /** The page stops scrolling by itself while something is carried. */
  onDragging: (dragging: boolean) => void
  /** Whether what is carried is over the bin (`binPlace.ts`), which the page draws. */
  onOverBin: (over: boolean) => void
}) {
  const router = useRouter()
  const tab = useBookTab()
  const dispatch = useAppDispatch()
  const { data: statuses = [] } = useListStatusesQuery()
  const saved = useSavedBookcase()
  const { left, right } = usePageFrame()
  const window = useWindowDimensions()
  const [width, setWidth] = useState(window.width)
  const inner = Math.max(0, width - left - right)
  const sizes = shelfSizes(inner, coverHeight(1000, "text") / 1000)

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

  const shelves = useMemo(
    () => arrangeBookcase(books, saved, chosen),
    [books, saved, chosen],
  )
  const allShelves = useMemo(
    () => (all === books ? shelves : arrangeBookcase(all, saved, chosen)),
    [all, books, shelves, saved, chosen],
  )
  const [drag, setDrag] = useState<{ id: string; width: number } | null>(null)
  const [target, setTarget] = useState<{ shelf: string; index: number } | null>(
    null,
  )
  // What `end` reads: a move and the letting go can come before React draws the move.
  const carried = useRef<{ id: string; width: number } | null>(null)
  const aim = useRef<{ shelf: string; index: number } | null>(null)
  /** Lifted, and its place on the screen is being asked: a finger let go by then lifts nothing. */
  const lifting = useRef(false)
  const inBin = useRef(false)
  const armed = useRef(false)
  const binHot = useSharedValue(false)
  const deleteBook = useDeleteBook()

  // Where each shelf's rows begin on the bookcase, and where they stand without the lifted thing.
  const shelfTops = useRef(new Map<string, number>())
  const rowTops = useRef(new Map<string, number>())
  const hitRows = useRef(new Map<string, ReturnType<typeof placeOnRows>>())
  const root = useRef<HostInstance>(null)
  const start = useRef({ x: 0, y: 0, scroll: 0 })

  const fingerX = useSharedValue(0)
  const fingerY = useSharedValue(0)
  const grabX = useSharedValue(0)
  const grabY = useSharedValue(0)
  const rootX = useSharedValue(0)
  const rootY = useSharedValue(0)
  const startScroll = useSharedValue(0)
  const carrying = useSharedValue(false)

  const widthOf = useCallback(
    (id: string) => {
      for (const shelf of shelves) {
        const item = shelf.items.find((it) => it.id === id)
        if (item) return itemWidth(item, sizes.cover)
      }
      return 0
    },
    [shelves, sizes.cover],
  )

  const over = useCallback(
    (x: number, y: number) => {
      const bx = x - start.current.x - left
      const by =
        y - start.current.y + (scroll.offset.get() - start.current.scroll)
      let found: { shelf: string; index: number } | null = null
      for (const shelf of shelves) {
        const top =
          (shelfTops.current.get(shelf.id) ?? 0) +
          (rowTops.current.get(shelf.id) ?? 0)
        if (by < top - OVER_HEADING && found) break
        const placed = hitRows.current.get(shelf.id) ?? []
        const row = Math.max(
          0,
          Math.min(rowCount(placed), Math.floor((by - top) / sizes.row)),
        )
        found = { shelf: shelf.id, index: dropIndex(placed, row, bx) }
      }
      if (
        found &&
        (aim.current?.shelf !== found.shelf ||
          aim.current.index !== found.index)
      ) {
        aim.current = found
        setTarget(found)
      }
    },
    [left, scroll.offset, shelves, sizes.row],
  )

  const begin = useCallback(
    (id: string, x: number, y: number, inX: number, inY: number) => {
      lifting.current = true
      root.current?.measureInWindow((rx, ry) => {
        if (!lifting.current) return
        lifting.current = false
        // The bin wakes only once the finger has been outside it, so a book that stands where
        // the bin comes up is not thrown away by lifting it and letting go.
        inBin.current = false
        armed.current = false
        binHot.set(false)
        onOverBin(false)
        start.current = { x: rx, y: ry, scroll: scroll.offset.get() }
        rootX.set(rx)
        rootY.set(ry)
        startScroll.set(scroll.offset.get())
        fingerX.set(x)
        fingerY.set(y)
        grabX.set(inX)
        grabY.set(inY)
        carrying.set(true)
        const shelf = shelves.find((s) => s.items.some((it) => it.id === id))
        const index = shelf?.items.findIndex((it) => it.id === id) ?? 0
        carried.current = { id, width: widthOf(id) }
        aim.current = shelf ? { shelf: shelf.id, index } : null
        setDrag(carried.current)
        setTarget(aim.current)
        onDragging(true)
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
          () => {},
        )
      })
    },
    [
      binHot,
      carrying,
      fingerX,
      fingerY,
      grabX,
      grabY,
      onDragging,
      onOverBin,
      rootX,
      rootY,
      scroll.offset,
      shelves,
      startScroll,
      widthOf,
    ],
  )

  const move = useCallback(
    (id: string, to: string, index: number) => {
      const book = all.find((b) => b.uuid === id)
      const from = allShelves.find((s) => s.items.some((it) => it.id === id))
      const fromIndex = from?.items.findIndex((it) => it.id === id) ?? 0
      const ids = (list: typeof shelves) =>
        list.find((s) => s.id === to)?.items.map((it) => it.id) ?? []
      const { saved: next, status } = moveOnBookcase(
        saved,
        all,
        id,
        to,
        placeAmongAll(ids(shelves), ids(allShelves), id, index),
        chosen,
      )
      const statusUuid = status
        ? statuses.find((s) => s.name === status.name)?.uuid
        : undefined
      // Without the library's statuses the book could not stay where it is put.
      if (status && !statusUuid) return
      changeBookcase(() => next)
      if (!status || !statusUuid || !book) return
      const old = book.status
      const forget = () => setChosen(({ [id]: _, ...others }) => others)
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
            forget()
            showToast({ text: "Couldn't change the status" })
          })
      }
      send(statusUuid, status.name)
      const title = shelves.find((s) => s.id === to)?.title ?? status.name
      showToast({
        text: `Moved to ${title}`,
        symbol: { name: "books.vertical", fallback: Library },
        // A book that had no status can't be given none again.
        ...(old && from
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
    },
    [all, allShelves, chosen, dispatch, saved, shelves, statuses],
  )

  /** Over the bin a book is asked about, and an ornament simply goes. */
  const throwAway = useCallback(
    (id: string) => {
      const book = all.find((b) => b.uuid === id)
      if (book) {
        deleteBook(book)
        return
      }
      const before = saved.ornaments
      changeBookcase((now) => removeOrnament(now, id))
      showToast({
        text: "Ornament Removed",
        undo: () => changeBookcase((now) => ({ ...now, ornaments: before })),
      })
    },
    [all, deleteBook, saved.ornaments],
  )

  const end = useCallback(() => {
    lifting.current = false
    if (!carrying.get()) return
    carrying.set(false)
    onDragging(false)
    const thing = carried.current
    const to = aim.current
    const binned = inBin.current
    carried.current = null
    aim.current = null
    inBin.current = false
    binHot.set(false)
    onOverBin(false)
    if (thing && binned) throwAway(thing.id)
    else if (thing && to) move(thing.id, to.shelf, to.index)
    setDrag(null)
    setTarget(null)
  }, [binHot, carrying, move, onDragging, onOverBin, throwAway])

  const bin = useCallback(
    (x: number, y: number) => {
      if (!carrying.get()) return
      const now = overBin(x, y, window.width, window.height)
      if (!now) armed.current = true
      if (!armed.current || now === inBin.current) return
      inBin.current = now
      binHot.set(now)
      onOverBin(now)
      if (now) void Haptics.selectionAsync().catch(() => {})
    },
    [binHot, carrying, onOverBin, window.height, window.width],
  )

  const latest = useRef({ begin, over, end, bin })
  latest.current = { begin, over, end, bin }
  const handlers: DragHandlers = useMemo(
    () => ({
      onBegin: (...args) => latest.current.begin(...args),
      onOver: (x, y) => {
        fingerX.set(x)
        fingerY.set(y)
        latest.current.bin(x, y)
        if (!inBin.current) latest.current.over(x, y)
      },
      onEnd: () => latest.current.end(),
    }),
    [fingerX, fingerY],
  )

  // Near the window's top or bottom the page scrolls under what is carried.
  useFrameCallback(() => {
    if (!carrying.get() || binHot.get()) return
    const y = fingerY.get()
    const speed =
      y < EDGE
        ? -FASTEST * (1 - y / EDGE)
        : y > window.height - EDGE
          ? FASTEST * (1 - (window.height - y) / EDGE)
          : 0
    if (speed === 0) return
    // Never above where the page was when the book came up (or its top), nor past its end.
    const now = scroll.offset.get()
    const top = Math.min(0, startScroll.get())
    const bottom = Math.max(
      top,
      scroll.contentHeight.get() - scroll.viewHeight.get() + UNDER_BARS,
    )
    const next = Math.max(top, Math.min(bottom, now + speed))
    if (next === now) return
    scrollTo(scroll.ref, 0, next, false)
    scheduleOnRN(handlers.onOver, fingerX.get(), y)
  })

  const lifted = useAnimatedStyle(() => ({
    transform: [
      { translateX: fingerX.get() - rootX.get() - grabX.get() },
      {
        translateY:
          fingerY.get() -
          rootY.get() -
          grabY.get() +
          (scroll.offset.get() - startScroll.get()) -
          10,
      },
      { scale: binHot.get() ? 0.7 : 1.08 },
      { rotate: "-3deg" },
    ],
    opacity: binHot.get() ? 0.6 : 1,
  }))

  const liftedItem = drag
    ? shelves.flatMap((s) => s.items).find((it) => it.id === drag.id)
    : undefined

  function newShelf() {
    Alert.prompt("New Shelf", "Give your shelf a name.", (name) => {
      if (name.trim())
        changeBookcase((now) => addShelf(now, name, `own-${Date.now()}`))
    })
  }

  function shelfMenu(id: string, title: string, action: "rename" | "remove") {
    if (action === "rename") {
      Alert.prompt(
        "Rename Shelf",
        undefined,
        (name) => changeBookcase((now) => renameShelf(now, id, name)),
        "plain-text",
        title,
      )
      return
    }
    Alert.alert(
      `Remove “${title}”?`,
      "Its books go back to the shelves of their status.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => changeBookcase((now) => removeShelf(now, id)),
        },
      ],
    )
  }

  return (
    <View
      ref={root}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{ gap: 28 }}
    >
      {shelves.map((shelf) => {
        const rest = shelf.items.filter((it) => it.id !== drag?.id)
        hitRows.current.set(
          shelf.id,
          placeOnRows(
            rest.map((it) => itemWidth(it, sizes.cover)),
            inner,
          ),
        )
        // What is carried stays where it was, without room and unseen: its finger is still on it.
        const shown: ShownItem[] = shelf.items.map((it) =>
          it.id === drag?.id ? { ...it, carried: true } : it,
        )
        if (drag && target?.shelf === shelf.id) {
          let at = 0
          for (let seen = 0; at < shown.length && seen < target.index; at++) {
            if (!("carried" in (shown[at] as object))) seen++
          }
          shown.splice(at, 0, { id: "gap", type: "gap" })
        }
        const placed = placeOnRows(
          shown.map((it) =>
            it.type === "gap"
              ? (drag?.width ?? 0)
              : "carried" in it
                ? 0
                : itemWidth(it, sizes.cover),
          ),
          inner,
        )
        return (
          <View
            key={shelf.id}
            onLayout={({ nativeEvent }) =>
              shelfTops.current.set(shelf.id, nativeEvent.layout.y)
            }
          >
            <BookcaseShelf
              shelf={shelf}
              shown={shown}
              placed={placed}
              sizes={sizes}
              inner={inner}
              side={{ left, right }}
              lifted={drag?.width ?? 0}
              handlers={handlers}
              onOpen={(book) => pushOnce(router, bookHref(tab, book.uuid))}
              moveTargets={shelves
                .filter((s) => s.id !== shelf.id)
                .map(({ id, title }) => ({ id, title }))}
              onMove={(id, to) => move(id, to, Number.MAX_SAFE_INTEGER)}
              onMenu={
                shelf.status === undefined
                  ? (action) => shelfMenu(shelf.id, shelf.title, action)
                  : undefined
              }
              onRowsLayout={({ nativeEvent }) =>
                rowTops.current.set(shelf.id, nativeEvent.layout.y)
              }
            />
          </View>
        )
      })}
      <View style={{ paddingLeft: left, paddingRight: right }}>
        <Pressable
          accessibilityRole="button"
          onPress={newShelf}
          className="bg-card h-12 flex-row items-center justify-center rounded-[14px]"
        >
          <Text className="text-primary text-[17px] font-semibold">
            New Shelf
          </Text>
        </Pressable>
      </View>
      {liftedItem ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              zIndex: 10,
              boxShadow: "0 18px 22px rgba(0,0,0,0.3)",
            },
            lifted,
          ]}
        >
          {liftedItem.type === "book" ? (
            <StandingBook book={liftedItem.book} cover={sizes.cover} />
          ) : (
            <Ornament
              kind={liftedItem.kind}
              height={Math.round(sizes.room * 0.86)}
            />
          )}
        </Animated.View>
      ) : null}
    </View>
  )
}
