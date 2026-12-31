// LOFI-FORK: one shelf of the bookcase: its heading and its rows of books (see docs/PLAN.md BS2,
// FORK.md).
import { memo } from "react"
import { View } from "react-native"

import { AppleSymbol } from "@/apple-look/AppleSymbol"
import { TapMenu } from "@/apple-look/TapMenu"
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"

import { type MoveTo } from "./DragItem"
import { ShelfThing } from "./ShelfThing"
import { Plank } from "./Standing"
import { type BookcaseShelf as Shelf } from "./bookcase"
import { type Carry } from "./dragGesture"
import { askRemoveShelf, askShelfName } from "./shelfNames"
import { OVER_BOOKS, PLANK, type ShelfSizes } from "./shelfRows"
import { type ShownShelf } from "./shownItems"

const SHELF_MENU = [
  { id: "rename", title: "Rename Shelf", icon: "pencil" },
  { id: "remove", title: "Remove Shelf", icon: "trash", destructive: true },
]

export const BookcaseShelf = memo(function BookcaseShelf({
  shelf,
  shown,
  first,
  end,
  slides,
  sizes,
  inner,
  left,
  right,
  carry,
  moveTo,
  onMoveTo,
  onHeading,
}: {
  shelf: Shelf<BookWithRelations>
  /** Its things with their places now, with the room that waits for what is carried. */
  shown: ShownShelf<BookWithRelations>
  /** The rows near the window, from `first` to before `end`: only these are drawn. */
  first: number
  end: number
  /** Whether things slide to their new places. */
  slides: boolean
  sizes: ShelfSizes
  inner: number
  left: number
  right: number
  carry: Carry
  /** All shelves, for VoiceOver's "Move to". */
  moveTo: readonly (MoveTo & { shelf: string })[]
  onMoveTo: (id: string, shelf: string) => void
  /** How high the heading is, with the room under it. */
  onHeading: (shelf: string, height: number) => void
}) {
  const { quiet } = useTone()
  const { id, title, items, status } = shelf
  const books = items.filter((item) => item.type === "book").length
  const others = moveTo.filter((to) => to.shelf !== id)
  const own = status === undefined
  const things = shown.things.filter(
    ({ row, carried }) => carried || (row >= first && row < end),
  )
  return (
    <View>
      <View
        onLayout={({ nativeEvent }) => onHeading(id, nativeEvent.layout.height)}
        className="flex-row items-baseline gap-2"
        style={{
          paddingLeft: left,
          paddingRight: right,
          paddingBottom: own ? 0 : 10,
        }}
      >
        {/* A long name takes a second line, and leaves the count and the menu on the screen. */}
        <Text
          className="shrink text-[22px] font-bold"
          numberOfLines={2}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <Text className="shrink-0" style={{ color: quiet, fontSize: 15 }}>
          {books === 1 ? "1 book" : `${books} books`}
        </Text>
        <View className="flex-1" />
        {own ? (
          <TapMenu
            label={`${title} shelf menu`}
            entries={SHELF_MENU}
            onSelect={(entry) => {
              if (entry === "remove") askRemoveShelf(id, title)
              else askShelfName(id, title)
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
        style={{
          marginLeft: left,
          width: inner,
          height: shown.rows * sizes.row,
        }}
      >
        {Array.from({ length: end - first }, (_, at) => first + at).map(
          (row) => (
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
          ),
        )}
        {shown.empty ? (
          <Text
            className="absolute w-full text-center"
            style={{ color: quiet, top: sizes.room / 2, fontSize: 13 }}
          >
            Hold a book and drop it here
          </Text>
        ) : null}
        {things.map(({ item, carried, row, x }) => (
          <ShelfThing
            key={item.id}
            id={item.id}
            thing={item.type === "book" ? item.book : item.kind}
            row={row}
            x={x}
            carried={carried}
            slides={slides}
            sizes={sizes}
            carry={carry}
            moveTo={others}
            onMoveTo={onMoveTo}
          />
        ))}
      </View>
    </View>
  )
})
