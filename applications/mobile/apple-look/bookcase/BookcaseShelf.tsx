// LOFI-FORK: one shelf of the bookcase: its heading and its rows of books (see docs/PLAN.md BS2,
// FORK.md).
import { type LayoutChangeEvent, View } from "react-native"
import Animated, { LinearTransition } from "react-native-reanimated"

import { AppleSymbol } from "@/apple-look/AppleSymbol"
import { TapMenu } from "@/apple-look/TapMenu"
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"

import { DragItem, type DragHandlers } from "./DragItem"
import { Ornament, Plank, StandingBook } from "./Standing"
import { type BookcaseItem, type BookcaseShelf as Shelf } from "./bookcase"
import {
  type PlacedItem,
  type ShelfSizes,
  PLANK,
  OVER_BOOKS,
  rowCount,
} from "./shelfRows"

/** Things slide to their new places in this time when one is lifted or let go. */
const SLIDE = LinearTransition.duration(180)

export type ShownItem =
  | (BookcaseItem<BookWithRelations> & { carried?: true })
  | { id: "gap"; type: "gap" }

const SHELF_MENU = [
  { id: "rename", title: "Rename Shelf", icon: "pencil" },
  { id: "remove", title: "Remove Shelf", icon: "trash", destructive: true },
]

export function BookcaseShelf({
  shelf,
  shown,
  placed,
  sizes,
  inner,
  side,
  lifted,
  handlers,
  onOpen,
  moveTargets,
  onMove,
  onMenu,
  onRowsLayout,
}: {
  shelf: Shelf<BookWithRelations>
  /** What stands on it now: without the lifted thing, with the gap where it would go. */
  shown: ShownItem[]
  placed: PlacedItem[]
  sizes: ShelfSizes
  inner: number
  side: { left: number; right: number }
  /** The lifted thing's width, which the gap keeps free. */
  lifted: number
  handlers: DragHandlers
  onOpen: (book: BookWithRelations) => void
  /** The other shelves, for VoiceOver's "Move to". */
  moveTargets: { id: string; title: string }[]
  onMove: (id: string, shelf: string) => void
  onMenu?: ((action: "rename" | "remove") => void) | undefined
  onRowsLayout: (event: LayoutChangeEvent) => void
}) {
  const { quiet } = useTone()
  const books = shelf.items.filter((item) => item.type === "book").length
  const rows = rowCount(placed)
  const actions = moveTargets.map(({ id, title }) => ({
    name: `move-${id}`,
    label: `Move to ${title}`,
  }))
  return (
    <View>
      <View
        className="flex-row items-baseline gap-2"
        style={{ paddingLeft: side.left, paddingRight: side.right }}
      >
        <Text className="text-[22px] font-bold" accessibilityRole="header">
          {shelf.title}
        </Text>
        <Text style={{ color: quiet, fontSize: 15 }}>
          {books === 1 ? "1 book" : `${books} books`}
        </Text>
        <View className="flex-1" />
        {onMenu ? (
          <TapMenu
            label={`${shelf.title} shelf menu`}
            entries={SHELF_MENU}
            onSelect={(id) => {
              onMenu(id === "remove" ? "remove" : "rename")
            }}
            trigger={
              <View className="h-11 w-11 items-center justify-center">
                <AppleSymbol name="ellipsis" points={17} color={quiet} />
              </View>
            }
          />
        ) : null}
      </View>
      <View
        onLayout={onRowsLayout}
        style={{
          marginLeft: side.left,
          width: inner,
          height: rows * sizes.row,
          marginTop: onMenu ? 0 : 10,
        }}
      >
        {Array.from({ length: rows }, (_, row) => (
          <View
            key={row}
            style={{
              position: "absolute",
              left: 0,
              top: (row + 1) * sizes.row - PLANK - OVER_BOOKS,
            }}
          >
            <Plank width={inner} />
          </View>
        ))}
        {shown.every((it) => it.type !== "gap" && it.carried) ? (
          <Text
            className="absolute w-full text-center"
            style={{ color: quiet, top: sizes.room / 2, fontSize: 13 }}
          >
            Hold a book and drop it here
          </Text>
        ) : null}
        {shown.map((item, index) => {
          const at = placed[index]
          if (!at) return null
          const bottom = (at.row + 1) * sizes.row - PLANK - OVER_BOOKS
          if (item.type === "gap") {
            return (
              <Animated.View
                key="gap"
                layout={SLIDE}
                style={{
                  position: "absolute",
                  left: at.x,
                  top: bottom - sizes.room,
                  width: lifted,
                  height: sizes.room,
                }}
              />
            )
          }
          const label =
            item.type === "book"
              ? item.book.title
              : `${item.kind[0]?.toUpperCase()}${item.kind.slice(1)}, an ornament`
          return (
            <Animated.View
              key={item.id}
              layout={SLIDE}
              style={{
                position: "absolute",
                left: at.x,
                bottom: rows * sizes.row - bottom,
                opacity: item.carried ? 0 : 1,
              }}
            >
              <DragItem
                id={item.id}
                handlers={handlers}
                onTap={
                  item.type === "book" ? () => onOpen(item.book) : undefined
                }
                label={label}
                actions={
                  item.type === "book"
                    ? [{ name: "activate", label: "Open" }, ...actions]
                    : actions
                }
                onAction={(name) => onMove(item.id, name.replace(/^move-/, ""))}
              >
                {item.type === "book" ? (
                  <StandingBook book={item.book} cover={sizes.cover} />
                ) : (
                  <Ornament
                    kind={item.kind}
                    height={Math.round(sizes.room * 0.86)}
                  />
                )}
              </DragItem>
            </Animated.View>
          )
        })}
      </View>
    </View>
  )
}
