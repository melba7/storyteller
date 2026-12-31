// LOFI-FORK: what stands on the bookcase's planks (see docs/PLAN.md BS2, FORK.md).
import { View } from "react-native"
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg"

import { useTone } from "@/apple-look/Tone"
import { BookCover } from "@/apple-look/books/BookCover"
import { coverHeight, coverKind } from "@/apple-look/books/bookSizes"
import { type BookWithRelations } from "@/database/books"

import { type OrnamentKind } from "./bookcase"
import { PAGE_EDGE, PLANK, type ShelfSizes } from "./shelfRows"

const PAGES = "#f4eee2"
const PAGE_LINES = "#d6cdbb"
/** The pages' edge, as wide as `PAGE_EDGE`, with three fine lines along it. */
const PAGES_EDGE = `linear-gradient(90deg, ${[0.24, 0.49, 0.74]
  .map((at) => [at, at + 0.12].map((stop) => `${stop * 100}%`))
  .map(
    ([from, to]) =>
      `${PAGES} ${from}, ${PAGE_LINES} ${from}, ${PAGE_LINES} ${to}, ${PAGES} ${to}`,
  )
  .join(", ")})`

/** How high a book or an ornament stands over its plank. */
export function standingHeight(
  thing: BookWithRelations | OrnamentKind,
  { cover, room }: ShelfSizes,
): number {
  return typeof thing === "string"
    ? Math.round(room * 0.86)
    : coverHeight(cover, coverKind(thing)) + PAGE_EDGE
}

/**
 * A book standing up: its cover in front, and behind it the top and the edge of its pages, as if
 * seen a little from the right and above. It is `cover` + `PAGE_EDGE` wide. The pages are two plain
 * views, set askew: a drawing of the size of the cover for every book took longer than the cover.
 */
export function StandingBook({
  book,
  cover,
}: {
  book: BookWithRelations
  cover: number
}) {
  const height = coverHeight(cover, coverKind(book))
  const e = PAGE_EDGE
  return (
    <View style={{ width: cover + e, height: height + e }}>
      <View
        style={{
          position: "absolute",
          left: e / 2,
          top: 0,
          width: cover,
          height: e,
          backgroundColor: PAGES,
          transform: [{ skewX: "-45deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          left: cover,
          top: e / 2,
          width: e,
          height,
          backgroundImage: PAGES_EDGE,
          transform: [{ skewY: "-45deg" }],
        }}
      />
      <View style={{ position: "absolute", left: 0, top: e }}>
        <BookCover book={book} width={cover} radius={2} />
        {/* The fold of the cover beside its spine. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 7,
            backgroundImage:
              "linear-gradient(90deg, rgba(0,0,0,0.28), rgba(255,255,255,0.16) 40%, rgba(0,0,0,0.05) 70%, transparent)",
          }}
        />
      </View>
    </View>
  )
}

/** The plank under a row: its top, and a lip at the front with a soft shadow under it. */
export function Plank({ width }: { width: number }) {
  const { card, line } = useTone()
  return (
    <View
      pointerEvents="none"
      style={{
        width,
        height: PLANK,
        borderRadius: 2,
        backgroundColor: card,
        borderBottomWidth: 3,
        borderBottomColor: line,
        boxShadow: "0 7px 12px -5px rgba(0,0,0,0.3)",
      }}
    />
  )
}

/** Our own small things between the books, drawn to stand `height` high. */
export function Ornament({
  kind,
  height,
}: {
  kind: OrnamentKind
  height: number
}) {
  const view = VIEWS[kind]
  const width = (height * view.width) / 78
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${view.width} 78`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {view.draw}
    </Svg>
  )
}

const VIEWS: Record<OrnamentKind, { width: number; draw: React.ReactNode }> = {
  plant: {
    width: 46,
    draw: (
      <>
        <Path d="M23 50 C14 38 6 34 3 22 C12 26 18 34 23 46 Z" fill="#4f8a4b" />
        <Path
          d="M23 50 C30 36 40 32 44 18 C34 24 28 32 23 46 Z"
          fill="#62a35c"
        />
        <Path
          d="M23 50 C20 32 22 16 26 4 C30 18 28 34 23 50 Z"
          fill="#3e7a3c"
        />
        <Path d="M10 50 L36 50 L32 77 L14 77 Z" fill="#c96f4a" />
        <Rect x={8} y={48} width={30} height={6} rx={2} fill="#b65f3d" />
      </>
    ),
  },
  candle: {
    width: 30,
    draw: (
      <>
        <Path d="M15 8 C11 14 11 19 15 22 C19 19 19 14 15 8 Z" fill="#ffb648" />
        <Path
          d="M15 13 C13 16 13 19 15 20 C17 19 17 16 15 13 Z"
          fill="#fff1c2"
        />
        <Rect x={14.3} y={21} width={1.4} height={5} fill="#333333" />
        <Rect x={8} y={25} width={14} height={40} rx={2} fill="#f3ead8" />
        <Rect x={8} y={25} width={4} height={40} fill="#ffffff" opacity={0.5} />
        <Ellipse cx={15} cy={70} rx={13} ry={4} fill="#9a8a6e" />
        <Rect x={5} y={64} width={20} height={6} rx={2} fill="#b3a283" />
      </>
    ),
  },
  globe: {
    width: 44,
    draw: (
      <>
        <Circle cx={22} cy={34} r={17} fill="#5b93c7" />
        <Path
          d="M12 26 C17 22 20 28 24 25 C27 23 30 27 33 30 C29 34 25 31 22 36 C19 40 14 37 12 33 Z"
          fill="#8cc27a"
        />
        <Path
          d="M20 44 C23 42 27 45 26 48 C23 50 21 48 20 44 Z"
          fill="#8cc27a"
        />
        <Path
          d="M4 34 A18 18 0 0 0 40 34"
          fill="none"
          stroke="#a88545"
          strokeWidth={2.5}
        />
        <Rect x={20.5} y={52} width={3} height={16} fill="#a88545" />
        <Ellipse cx={22} cy={72} rx={12} ry={4} fill="#8a6a35" />
      </>
    ),
  },
  stack: {
    width: 64,
    draw: (
      <>
        <Rect x={2} y={64} width={60} height={13} rx={1.5} fill="#2f4f6f" />
        <Rect x={58} y={65} width={3} height={11} fill={PAGES} />
        <Rect x={6} y={52} width={52} height={12} rx={1.5} fill="#a8432e" />
        <Rect x={54} y={53} width={3} height={10} fill={PAGES} />
        <Rect x={10} y={41} width={46} height={11} rx={1.5} fill="#d4b25c" />
        <Rect x={52} y={42} width={3} height={9} fill={PAGES} />
      </>
    ),
  },
}
