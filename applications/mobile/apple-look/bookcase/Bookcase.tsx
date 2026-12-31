// LOFI-FORK: Books' Home as a bookcase: a shelf for each status and Mo's own, where holding a book
// picks it up and puts it anywhere (see docs/PLAN.md BS2 to BS4, FORK.md).
import { useRouter } from "expo-router"
import { useCallback, useMemo, useRef, useState } from "react"
import { type HostInstance, Pressable, View } from "react-native"
import Animated from "react-native-reanimated"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { bookHref } from "@/apple-look/bookRoutes"
import { coverHeight } from "@/apple-look/books/bookSizes"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { pushOnce, timedPress } from "@/modules/podcasts/routes"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BookcaseShelf } from "./BookcaseShelf"
import { Standing } from "./ShelfThing"
import { askNewShelf } from "./shelfNames"
import { itemWidth, shelfSizes } from "./shelfRows"
import { UNDER_SHELF, rowTops, rowsSeen } from "./shelfWindow"
import { showShelf } from "./shownItems"
import { useBookcase } from "./useBookcase"
import { type Held, useCarry } from "./useCarry"
import { type BookcaseScroll, useSeen } from "./useSeen"

const TEXT_SHAPE = coverHeight(1000, "text") / 1000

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
  const { left, right, width: inner } = usePageFrame()
  const room = useWindowFrame()
  const sizes = useMemo(() => shelfSizes(inner, TEXT_SHAPE), [inner])
  const { shelves, move, throwAway } = useBookcase(books, all)
  const [held, setHeld] = useState<Held | null>(null)
  const [headings, setHeadings] = useState<Record<string, number>>({})
  const { seen, onLayout } = useSeen(scroll, room.height)

  const shown = useMemo(
    () =>
      shelves.map((shelf) =>
        showShelf(shelf, sizes.cover, inner, held, held?.aim ?? null),
      ),
    [held, inner, shelves, sizes.cover],
  )
  const tops = rowTops(
    shelves.map(({ id }, at) => ({
      rows: shown[at]?.rows ?? 1,
      heading: headings[id],
    })),
    sizes.row,
  )

  const root = useRef<HostInstance>(null)
  const { carry, lifted } = useCarry(held !== null, inner, {
    root,
    shelves: shelves.map(({ id }, at) => ({
      id,
      top: tops[at] ?? 0,
      placed: shown[at]?.without ?? [],
    })),
    row: sizes.row,
    left,
    room,
    scroll,
    find: (id) => {
      for (const { id: shelf, items } of shelves) {
        const index = items.findIndex((item) => item.id === id)
        const item = items[index]
        if (item)
          return {
            width: itemWidth(item, sizes.cover),
            aim: { shelf, index },
          }
      }
      return null
    },
    onHeld: (now) => {
      setHeld(now)
      onDragging(now !== null)
    },
    onOverBin,
    onTap: (id, at) => {
      timedPress(() => pushOnce(router, bookHref(id)))({
        nativeEvent: { timestamp: at },
      })
    },
    onMove: move,
    onThrowAway: throwAway,
  })

  const moveTo = useMemo(
    () =>
      shelves.map(({ id, title }) => ({
        shelf: id,
        name: id,
        label: `Move to ${title}`,
      })),
    [shelves],
  )
  const onHeading = useCallback((shelf: string, height: number) => {
    setHeadings((now) =>
      now[shelf] === height ? now : { ...now, [shelf]: height },
    )
  }, [])
  const carried = held
    ? shelves.flatMap(({ items }) => items).find(({ id }) => id === held.id)
    : undefined

  return (
    <View ref={root} onLayout={onLayout} style={{ gap: UNDER_SHELF }}>
      {shelves.map((shelf, at) => {
        const now = shown[at]
        if (!now) return null
        const { first, end } = rowsSeen(
          tops[at] ?? 0,
          sizes.row,
          now.rows,
          seen,
        )
        return (
          <BookcaseShelf
            key={shelf.id}
            shelf={shelf}
            shown={now}
            first={first}
            end={end}
            slides={held !== null}
            sizes={sizes}
            inner={inner}
            left={left}
            right={right}
            carry={carry}
            moveTo={moveTo}
            onMoveTo={(id, to) => move(id, to, Number.MAX_SAFE_INTEGER)}
            onHeading={onHeading}
          />
        )
      })}
      <View style={{ paddingLeft: left, paddingRight: right }}>
        <Pressable
          accessibilityRole="button"
          onPress={askNewShelf}
          className="bg-card h-12 flex-row items-center justify-center rounded-[14px]"
        >
          <Text className="text-primary text-[17px] font-semibold">
            New Shelf
          </Text>
        </Pressable>
      </View>
      {carried ? (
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
          <Standing
            thing={carried.type === "book" ? carried.book : carried.kind}
            sizes={sizes}
          />
        </Animated.View>
      ) : null}
    </View>
  )
}
